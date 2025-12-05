import io
import os
import base64
import uvicorn
import joblib
import librosa
import numpy as np
import cv2
import tensorflow as tf
import shap
import matplotlib
import matplotlib.pyplot as plt
from fastapi import FastAPI, UploadFile, File, HTTPException
from contextlib import asynccontextmanager
from PIL import Image
import google.generativeai as genai
from fastapi.middleware.cors import CORSMiddleware
import tempfile

# Force Matplotlib to use a non-interactive backend (crucial for servers)
matplotlib.use('Agg')

# ==========================================================
# 1. CONFIGURATION & GLOBAL STATE
# ==========================================================
# REPLACE WITH YOUR ACTUAL API KEY
GEMINI_API_KEY = "GEMINI_API_KEY" 

# Global variables to hold models
models = {}

# Constants
SR = 16000
N_MFCC = 13
MAX_LEN = SR * 4

# Gemini Setup
genai.configure(api_key=GEMINI_API_KEY)
gemini_model = genai.GenerativeModel('gemini-2.5-flash')

# ==========================================================
# 2. LIFESPAN (MODEL LOADING)
# ==========================================================
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Loads models on startup to make the API fast."""
    print("Loading models...")
    try:
        # Update these paths to where your models actually live on the server
        base_path = "." # Assumes models are in the same folder as main.py
        
        models["binary_clf"] = joblib.load(os.path.join(base_path, "binary_classifier_lgbm.pkl"))
        models["binary_scaler"] = joblib.load(os.path.join(base_path, "binary_scaler.pkl"))
        models["multiclass_model"] = tf.keras.models.load_model(os.path.join(base_path, "audio_pathology_model.keras"))
        models["scaler"] = joblib.load(os.path.join(base_path, "scaler.gz"))
        models["le"] = joblib.load(os.path.join(base_path, "label_encoder.gz"))
        
        # Pre-calculate Conv Layer name
        models["last_conv_layer"] = find_last_conv_layer(models["multiclass_model"])
        
        print("All models loaded successfully!")
    except Exception as e:
        print(f"Error loading models: {e}")
    
    yield
    
    print("Shutting down...")
    models.clear()

app = FastAPI(lifespan=lifespan, title="Voice Pathology XAI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"], # <--- 2. Add your frontend URL
    allow_credentials=True,
    allow_methods=["*"], # Allows all methods (POST, GET, etc.)
    allow_headers=["*"], # Allows all headers
)

# ==========================================================
# 3. HELPER FUNCTIONS
# ==========================================================
def find_last_conv_layer(model):
    last_conv = None
    def search(layer):
        nonlocal last_conv
        if isinstance(layer, (tf.keras.layers.Conv1D, tf.keras.layers.Conv2D)):
            last_conv = layer.name
        if hasattr(layer, "layers"):
            for sub in layer.layers:
                search(sub)
    for l in model.layers:
        search(l)
    return last_conv

def extract_mean_melspec(y, sr, n_mels=128):
    mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=n_mels)
    mel_db = librosa.power_to_db(mel, ref=np.max)
    return np.mean(mel_db, axis=1)

def extract_enhanced_features(audio, sr):
    if len(audio) > MAX_LEN:
        audio = audio[:MAX_LEN]
    else:
        audio = np.pad(audio, (0, MAX_LEN - len(audio)), "constant")
    mfcc = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=N_MFCC)
    d1 = librosa.feature.delta(mfcc)
    d2 = librosa.feature.delta(mfcc, order=2)
    return np.concatenate([mfcc, d1, d2])

def get_hz_from_mel(mel_bin, sr=16000, n_mels=128):
    mel_freqs = librosa.mel_frequencies(n_mels=n_mels, fmin=0, fmax=sr/2)
    return int(mel_freqs[mel_bin])

def figure_to_base64_and_pil(fig):
    """Returns Base64 string (for Frontend) AND PIL Image (for Gemini)."""
    buf = io.BytesIO()
    fig.savefig(buf, format='png', bbox_inches='tight')
    buf.seek(0)
    
    # Create PIL for Gemini
    pil_img = Image.open(buf).copy()
    
    # Create Base64 for API Response
    buf.seek(0)
    b64_str = base64.b64encode(buf.read()).decode("utf-8")
    
    plt.close(fig) # Important: Close memory to prevent leaks
    return b64_str, pil_img

# ==========================================================
# 4. GRAD-CAM LOGIC
# ==========================================================
def generate_gradcam_manual(model, input_tensor, target_layer_name):
    x = tf.cast(input_tensor, tf.float32)
    with tf.GradientTape() as tape:
        tape.watch(x)
        conv_output = None
        # Manual Forward Pass
        for layer in model.layers:
            if hasattr(layer, "layers") and not isinstance(layer, tf.keras.Model):
                for sub_layer in layer.layers:
                    x = sub_layer(x)
                    if sub_layer.name == target_layer_name: conv_output = x
            else:
                x = layer(x)
                if layer.name == target_layer_name: conv_output = x
        preds = x
        top_pred_index = tf.argmax(preds[0])
        loss = preds[:, top_pred_index]
    
    grads = tape.gradient(loss, conv_output)
    if grads is None: return None
    
    pooled_grads = tf.reduce_mean(grads, axis=1)
    cam = tf.reduce_sum(pooled_grads * conv_output[0], axis=-1)
    cam = np.maximum(cam, 0)
    if cam.max() != 0: cam /= cam.max()
    return cam

# ==========================================================
# 5. API ENDPOINT
# ==========================================================
@app.post("/analyze")
async def analyze_audio(file: UploadFile = File(...)):
    if not models:
        raise HTTPException(status_code=500, detail="Models not loaded")

    # 1. READ AUDIO FILE (Fixed for Windows PermissionError)
    content = await file.read()
    
    # Create a temp file but set delete=False so we can close it before reading
    with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as tmp:
        tmp.write(content)
        tmp_path = tmp.name  # Save the path
    
    try:
        # Now the file is closed, so Librosa can open it without PermissionError
        y, sr = librosa.load(tmp_path, sr=SR)
        audio_path_name = file.filename
    finally:
        # Manually delete the temp file to keep the server clean
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    # Initialize Response Structure
    response = {
        "filename": audio_path_name,
        "status": "Processing",
        "stage1": {},
        "stage2": {},
        "final_report": ""
    }

    # --- STAGE 1: BINARY ---
    mean_features = extract_mean_melspec(y, sr)
    scaled_bin = models["binary_scaler"].transform([mean_features])
    bin_pred = models["binary_clf"].predict(scaled_bin)[0]
    bin_prob = float(models["binary_clf"].predict_proba(scaled_bin)[0][1])

    bin_label = "Healthy" if bin_pred == 0 else "Pathological"
    response["stage1"]["result"] = bin_label
    response["stage1"]["confidence"] = f"{bin_prob:.2%}"

    # If Healthy, stop early
    if bin_pred == 0:
        response["final_report"] = f"**Result:** Healthy Voice Detected ({bin_prob:.2%}). No further analysis required."
        return response

    # --- STAGE 1 XAI (SHAP - FIXED LOGIC) ---
    explainer = shap.TreeExplainer(models["binary_clf"])
    shap_output = explainer.shap_values(scaled_bin)
    
    # Robust check for SHAP output structure
    if isinstance(shap_output, list):
        if len(shap_output) > 1:
            shap_vals = shap_output[1] # Standard binary (Class 0, Class 1)
        else:
            shap_vals = shap_output[0] # New LightGBM format (Single array)
    else:
        shap_vals = shap_output # Sometimes it returns a direct array

    # Labels
    feature_names = []
    for i in range(128):
        hz = get_hz_from_mel(i)
        label = f"{hz}Hz (Low)" if hz < 300 else f"{hz}Hz (Mid)" if hz < 2000 else f"{hz}Hz (High)"
        feature_names.append(label)

    # Plot
    fig_shap = plt.figure(figsize=(10, 5))
    shap.bar_plot(shap_vals[0], feature_names=feature_names, max_display=10, show=False)
    plt.title("Frequency Importance Analysis")
    plt.tight_layout()
    
    b64_shap, pil_shap = figure_to_base64_and_pil(fig_shap)
    response["stage1"]["shap_plot_base64"] = b64_shap

    # Gemini Stage 1
    prompt_s1 = "Explain this SHAP plot for a pathological voice. Which frequency ranges (Low, Mid, High) are abnormal? Keep it brief for a doctor."
    try:
        res_s1 = gemini_model.generate_content([prompt_s1, pil_shap])
        response["stage1"]["ai_analysis"] = res_s1.text
    except:
        response["stage1"]["ai_analysis"] = "AI Interpretation unavailable."

    # --- STAGE 2: MULTICLASS ---
    feats = extract_enhanced_features(y, sr)
    feats_t = feats.T
    feats_scaled = models["scaler"].transform(feats_t)
    model_input = np.expand_dims(feats_scaled, axis=0)

    mc_preds = models["multiclass_model"].predict(model_input, verbose=0)[0]
    idx = np.argmax(mc_preds)
    disease = models["le"].inverse_transform([idx])[0].replace("_converted", "")
    
    response["stage2"]["diagnosis"] = disease
    response["stage2"]["confidence"] = f"{float(mc_preds[idx]):.2%}"

    # --- STAGE 2 XAI (GRAD-CAM) ---
    cam = generate_gradcam_manual(models["multiclass_model"], model_input, models["last_conv_layer"])
    
    if cam is not None:
        # Resize & Color
        cam_resized = cv2.resize(cam, (feats.shape[1], feats.shape[0]))
        heat = cv2.applyColorMap((cam_resized*255).astype("uint8"), cv2.COLORMAP_JET)
        norm_feats = 255 * (feats - feats.min()) / (feats.max() - feats.min() + 1e-6)
        norm_rgb = cv2.cvtColor(norm_feats.astype("uint8"), cv2.COLOR_GRAY2RGB)
        overlay = cv2.addWeighted(norm_rgb, 0.6, heat, 0.4, 0)

        fig_cam = plt.figure(figsize=(12, 5))
        plt.imshow(overlay, origin='lower', aspect='auto')
        plt.title(f"Grad-CAM Attention: {disease}")
        plt.ylabel("MFCCs (Texture)")
        plt.xlabel("Time Frames")
        plt.tight_layout()

        b64_cam, pil_cam = figure_to_base64_and_pil(fig_cam)
        response["stage2"]["gradcam_plot_base64"] = b64_cam

        # Gemini Stage 2
        prompt_s2 = f"This is a Grad-CAM for {disease}. Y-axis is MFCCs (texture), X-axis is time. Yellow areas are disease indicators. Is the issue constant (horizontal band) or intermittent (vertical)? Is it texture (top Y) or tone (bottom Y)?"
        try:
            res_s2 = gemini_model.generate_content([prompt_s2, pil_cam])
            response["stage2"]["ai_analysis"] = res_s2.text
        except:
             response["stage2"]["ai_analysis"] = "AI Interpretation unavailable."

    # --- FINAL REPORT GENERATION ---
    final_prompt = f"""
    Generate a professional medical summary.
    File: {audio_path_name}
    Prediction: {disease}
    
    Spectral Analysis (Stage 1): {response['stage1'].get('ai_analysis', 'N/A')}
    Temporal Analysis (Stage 2): {response['stage2'].get('ai_analysis', 'N/A')}
    
    Format as Markdown with a header "Automated Voice Pathology Report" and a section "Clinical Interpretation".
    """
    try:
        final_rep = gemini_model.generate_content(final_prompt)
        response["final_report"] = final_rep.text
    except:
        response["final_report"] = "Could not generate final summary."

    return response

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)