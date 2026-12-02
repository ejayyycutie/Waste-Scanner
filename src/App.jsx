import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import { Camera, RefreshCw, Volume2, VolumeX, Leaf, Recycle, HelpCircle, Trash2 } from 'lucide-react';

// Keywords para i-map ang nakita ng AI sa Nabubulok vs Di-Nabubulok
const BIODEGRADABLE_KEYWORDS = [
  'banana', 'apple', 'orange', 'lemon', 'pineapple', 'strawberry', 'mango',
  'vegetable', 'broccoli', 'carrot', 'cabbage', 'potato', 'tomato', 'onion',
  'garlic', 'corn', 'mushroom', 'bread', 'pizza', 'burger', 'rice', 'meat',
  'chicken', 'fish', 'egg', 'leaf', 'flower', 'plant', 'wood', 'paper',
  'cardboard', 'carton', 'tissue', 'napkin', 'envelope', 'book', 'food'
];

const NON_BIODEGRADABLE_KEYWORDS = [
  'bottle', 'water bottle', 'pill bottle', 'plastic', 'bag', 'cup', 'can',
  'tin', 'soda', 'beer', 'glass', 'jar', 'mug', 'plate', 'bowl', 'fork',
  'spoon', 'knife', 'pen', 'pencil', 'phone', 'mouse', 'keyboard', 'battery',
  'wrapper', 'packet', 'tube', 'container', 'bucket', 'pail', 'shoe', 'sandal',
  'cloth', 'shirt', 'towel', 'mask', 'styrofoam', 'foil', 'metal', 'wire'
];

function classifyWaste(predictions) {
  if (!predictions || predictions.length === 0) {
    return {
      type: 'UNKNOWN',
      title: 'HINDI MATUKOY',
      sack: 'Subukang ilapit o itapat nang maayos sa camera',
      detected: 'Walang malinaw na bagay',
      confidence: 0
    };
  }

  const top = predictions[0];
  const label = top.className.toLowerCase();
  const confidence = Math.round(top.probability * 100);

  const isBio = BIODEGRADABLE_KEYWORDS.some((kw) => label.includes(kw));
  const isNonBio = NON_BIODEGRADABLE_KEYWORDS.some((kw) => label.includes(kw));

  if (isBio && !isNonBio) {
    return {
      type: 'NABUBULOK',
      title: '🟢 NABUBULOK (Biodegradable)',
      sack: 'Ilagay sa SAKO NG NABUBULOK (Berde)',
      detected: top.className.split(',')[0],
      confidence
    };
  }

  if (isNonBio) {
    return {
      type: 'DI-NABUBULOK',
      title: '🔵 DI-NABUBULOK (Non-Biodegradable)',
      sack: 'Ilagay sa SAKO NG DI-NABUBULOK (Asul)',
      detected: top.className.split(',')[0],
      confidence
    };
  }

  return {
    type: 'DI-NABUBULOK',
    title: '🟡 SURIIN / DI-NABUBULOK',
    sack: 'Kung hindi pagkain o papel, ilagay sa DI-NABUBULOK',
    detected: top.className.split(',')[0],
    confidence
  };
}

export default function App() {
  const videoRef = useRef(null);
  const [model, setModel] = useState(null);
  const [loadingModel, setLoadingModel] = useState(true);
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState('environment'); // Back camera sa phone
  const [counts, setCounts] = useState({ nabubulok: 0, diNabubulok: 0 });

  // 1. Load Offline AI Model
  useEffect(() => {
    async function initAI() {
      try {
        await tf.ready();
        const loadedModel = await mobilenet.load({ version: 2, alpha: 1.0 });
        setModel(loadedModel);
        setLoadingModel(false);
      } catch (err) {
        console.error(err);
        setCameraError('Hindi ma-load ang AI model. Siguraduhing may internet sa unang bukas para ma-cache.');
        setLoadingModel(false);
      }
    }
    initAI();
  }, []);

  // 2. Start Phone/Laptop Camera
  useEffect(() => {
    let stream = null;
    async function startCamera() {
      setCameraError('');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        setCameraError('Hindi mabuksan ang camera. I-allow ang Camera permission sa browser.');
      }
    }
    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [facingMode]);

  // 3. Voice Alert Function
  const speakResult = (text) => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'tl-PH';
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
  };

  // 4. Scan Trash Handler
  const handleScan = async () => {
    if (!model || !videoRef.current || scanning) return;
    setScanning(true);

    try {
      const predictions = await model.classify(videoRef.current);
      const classification = classifyWaste(predictions);
      setResult(classification);

      if (classification.type === 'NABUBULOK') {
        setCounts((prev) => ({ ...prev, nabubulok: prev.nabubulok + 1 }));
        speakResult('Nabubulok. Ilagay sa sako ng nabubulok.');
      } else {
        setCounts((prev) => ({ ...prev, diNabubulok: prev.diNabubulok + 1 }));
        speakResult('Di-nabubulok. Ilagay sa sako ng di-nabubulok.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center p-4">
      {/* Header */}
      <header className="w-full max-w-md flex items-center justify-between py-2 mb-3">
        <div className="flex items-center gap-2">
          <Trash2 className="w-6 h-6 text-emerald-400" />
          <h1 className="text-lg font-bold tracking-tight">AI Basura Scanner</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700"
            title="Toggle Voice"
          >
            {voiceEnabled ? <Volume2 className="w-5 h-5 text-emerald-400" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
          </button>
          <button
            onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700"
            title="Switch Camera"
          >
            <RefreshCw className="w-5 h-5 text-sky-400" />
          </button>
        </div>
      </header>

      {/* Stats Counter */}
      <div className="w-full max-w-md grid grid-cols-2 gap-3 mb-4">
        <div className="bg-emerald-950/60 border border-emerald-700/50 rounded-xl p-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-300">Nabubulok</p>
            <p className="text-2xl font-extrabold text-emerald-400">{counts.nabubulok}</p>
          </div>
          <Leaf className="w-7 h-7 text-emerald-400 opacity-80" />
        </div>
        <div className="bg-sky-950/60 border border-sky-700/50 rounded-xl p-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-sky-300">Di-Nabubulok</p>
            <p className="text-2xl font-extrabold text-sky-400">{counts.diNabubulok}</p>
          </div>
          <Recycle className="w-7 h-7 text-sky-400 opacity-80" />
        </div>
      </div>

      {/* Camera Viewport */}
      <div className="relative w-full max-w-md aspect-[3/4] bg-slate-900 rounded-2xl overflow-hidden border-2 border-slate-800 shadow-xl">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />

        {/* Target Frame Overlay */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="w-56 h-56 border-2 border-dashed border-white/60 rounded-2xl" />
        </div>

        {/* Loading Model Badge */}
        {loadingModel && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center p-4 text-center">
            <div className="w-10 h-10 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="font-semibold">Nilo-load ang Offline AI Model...</p>
            <p className="text-xs text-slate-400 mt-1">Isang beses lang ito magda-download.</p>
          </div>
        )}

        {/* Camera Error */}
        {cameraError && (
          <div className="absolute inset-0 bg-red-950/90 flex items-center justify-center p-6 text-center">
            <p className="text-sm font-medium text-red-200">{cameraError}</p>
          </div>
        )}

        {/* Result Caption Banner */}
        {result && !loadingModel && (
          <div
            className={`absolute bottom-3 left-3 right-3 p-4 rounded-xl shadow-lg border backdrop-blur-md transition-all ${
              result.type === 'NABUBULOK'
                ? 'bg-emerald-900/90 border-emerald-400 text-white'
                : 'bg-sky-900/90 border-sky-400 text-white'
            }`}
          >
            <p className="text-xl font-black tracking-wide">{result.title}</p>
            <p className="text-sm font-semibold mt-1">{result.sack}</p>
            <p className="text-xs opacity-80 mt-2 flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5" />
              Nakita ng AI: <span className="capitalize font-medium">{result.detected}</span> ({result.confidence}%)
            </p>
          </div>
        )}
      </div>

      {/* Scan Button */}
      <button
        onClick={handleScan}
        disabled={loadingModel || scanning || !!cameraError}
        className="w-full max-w-md mt-4 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-lg flex items-center justify-center gap-2 shadow-lg transition"
      >
        <Camera className="w-6 h-6" />
        {scanning ? 'Sinusuri ang Basura...' : 'I-SCAN ANG BASURA'}
      </button>
    </div>
  );
}