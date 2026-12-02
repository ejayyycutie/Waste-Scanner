import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import { Camera, RefreshCw, Volume2, VolumeX, Leaf, Recycle, Trash2, Search } from 'lucide-react';

// COMPREHENSIVE DICTIONARY: Lahat ng klase ng NABUBULOK (Biodegradable)
const BIO_WORDS = [
  // Gulay, Lamang-lupa & Spices
  'ginger', 'luya', 'garlic', 'bawang', 'onion', 'sibuyas', 'potato', 'patatas',
  'sweet potato', 'kamote', 'cassava', 'kamoteng kahoy', 'taro', 'gabi', 'ube',
  'carrot', 'karot', 'cabbage', 'repolyo', 'pechay', 'kangkong', 'malunggay',
  'spinach', 'lettuce', 'broccoli', 'cauliflower', 'tomato', 'kamatis',
  'eggplant', 'talong', 'squash', 'kalabasa', 'ampalaya', 'bitter gourd',
  'okra', 'sitaw', 'string bean', 'bean', 'monggo', 'corn', 'mais',
  'cucumber', 'pipino', 'radish', 'labanos', 'sayote', 'chayote', 'upo', 'patola',
  'pepper', 'sili', 'bell pepper', 'celery', 'parsley', 'cilantro', 'wansoy',
  'mushroom', 'kabute', 'bamboo shoot', 'labong', 'singkamas', 'turnip',
  'vegetable', 'gulay', 'root', 'tuber', 'bulb', 'herb', 'spice',

  // Prutas & Balat ng Prutas
  'banana', 'saging', 'apple', 'mansanas', 'orange', 'dalandan', 'ponkan',
  'calamansi', 'kalamansi', 'lemon', 'lime', 'dayap', 'pineapple', 'pinya',
  'mango', 'mangga', 'papaya', 'watermelon', 'pakwan', 'melon', 'cantaloupe',
  'strawberry', 'grape', 'ubas', 'avocado', 'abokado', 'coconut', 'niyog', 'buko',
  'guava', 'bayabas', 'jackfruit', 'langka', 'durian', 'rambutan', 'lanzones',
  'mangosteen', 'pomelo', 'suha', 'guyabano', 'atis', 'chico', 'santol',
  'starfruit', 'balimbing', 'duhat', 'siniguelas', 'tamarind', 'sampalok',
  'pear', 'peach', 'plum', 'cherry', 'kiwi', 'fig', 'pomegranate', 'berry',
  'fruit', 'prutas', 'peel', 'balat', 'rind', 'seed', 'buto', 'core', 'husk', 'bunot',

  // Pagkain, Tirang Ulam, Karne, Isda & Tinapay
  'food', 'pagkain', 'leftover', 'kanin', 'rice', 'ulam', 'meat', 'karne',
  'pork', 'baboy', 'beef', 'baka', 'chicken', 'manok', 'fish', 'isda',
  'shrimp', 'hipon', 'crab', 'alimango', 'shell', 'tulya', 'tahong', 'egg', 'itlog',
  'eggshell', 'balat ng itlog', 'bone', 'tinik', 'buto ng manok', 'bread', 'tinapay',
  'pandesal', 'cake', 'pastry', 'donut', 'cookie', 'biscuit', 'cracker',
  'pizza', 'burger', 'sandwich', 'pasta', 'noodle', 'pancit', 'spaghetti',
  'soup', 'sabaw', 'sauce', 'cheese', 'keso', 'butter', 'tofu', 'tokwa',
  'nut', 'mani', 'peanut', 'cashew', 'kasoy', 'walnut', 'almond', 'chocolate',
  'dough', 'bakery', 'pretzel', 'bagel', 'croissant', 'hotdog', 'sausage', 'bacon',

  // Halaman, Dahon, Kahoy & Natural Materials
  'leaf', 'leaves', 'dahon', 'flower', 'bulaklak', 'plant', 'halaman', 'grass', 'damo',
  'weed', 'twig', 'sanga', 'branch', 'wood', 'kahoy', 'bark', 'sawdust', 'kusot',
  'bamboo', 'kawayan', 'straw', 'dayami', 'soil', 'lupa', 'compost', 'abono',
  'hair', 'buhok', 'nail', 'kuko', 'feather', 'balahibo', 'cotton', 'bulak',
  'abaca', 'jute', 'rattan', 'yantok', 'buri', 'banig',

  // Papel & Karton (Malinis o may konting mantsa ng pagkain)
  'paper', 'papel', 'cardboard', 'karton', 'carton', 'box', 'kahon',
  'tissue', 'napkin', 'paper towel', 'newspaper', 'diyaryo', 'magazine',
  'envelope', 'sobre', 'book', 'libro', 'notebook', 'pad', 'receipt', 'resibo',
  'paper bag', 'brown bag', 'egg tray', 'karton ng itlog', 'toilet paper',
  'tea bag', 'coffee grounds', 'sapal ng kape', 'toothpick', 'palito', 'popsicle stick',

  // ImageNet Scientific / Fungi / Food Classes na madalas lumabas sa MobileNet
  'custard apple', 'head cabbage', 'acorn', 'hip', 'ear', 'corn',
  'coral fungus', 'agaric', 'gyromitra', 'stinkhorn', 'earthstar',
  'hen-of-the-woods', 'bolete', 'fungus', 'zucchini', 'spaghetti squash',
  'acorn squash', 'butternut squash', 'mashed potato', 'guacamole', 'consomme',
  'trifle', 'ice cream', 'ice lolly', 'french loaf', 'meat loaf', 'burrito', 'enchilada'
];

// COMPREHENSIVE DICTIONARY: Lahat ng klase ng DI-NABUBULOK (Non-Biodegradable)
const NON_BIO_WORDS = [
  // Plastics & Packaging
  'plastic', 'plastik', 'bottle', 'bote', 'water bottle', 'mineral water',
  'softdrinks', 'soda bottle', 'gallon', 'galon', 'jug', 'container', 'tupperware',
  'bag', 'plastic bag', 'supot', 'sando bag', 'cellophane', 'selopin', 'zip lock',
  'wrapper', 'balot', 'chichirya', 'sachet', 'shampoo sachet', 'packet', 'pouch',
  'cup', 'plastic cup', 'straw', 'plastic straw', 'lid', 'takip', 'cap', 'tansan',
  'styrofoam', 'styro', 'foam', 'bubble wrap', 'tape', 'scotch tape', 'duct tape',
  'bucket', 'timba', 'pail', 'tabo', 'dipper', 'basin', 'palanggana', 'hanger',
  'comb', 'suklay', 'toothbrush', 'sepilyo', 'toothpaste tube', 'razor', 'labaha',
  'pen', 'ballpen', 'marker', 'pentel pen', 'ruler', 'folder', 'plastic envelope',
  'toy', 'laruan', 'lego', 'pipe', 'pvc', 'hose', 'tarpaulin', 'tarp',

  // Metal, Lata & Foil
  'can', 'lata', 'tin', 'tin can', 'soda can', 'aluminum', 'foil', 'aluminum foil',
  'metal', 'bakal', 'steel', 'iron', 'copper', 'tanso', 'brass', 'wire', 'alambre',
  'nail', 'pako', 'screw', 'turnilyo', 'bolt', 'nut', 'spring', 'chain', 'kadena',
  'key', 'susi', 'padlock', 'kandado', 'coin', 'barya', 'spoon', 'kutsara',
  'fork', 'tinidor', 'knife', 'kutsilyo', 'pan', 'kawali', 'pot', 'kaldero',
  'bottle cap', 'canister', 'aerosol', 'spray can', 'blade', 'staple', 'paperclip',

  // Salamin & Ceramics
  'glass', 'salamin', 'baso', 'glass bottle', 'bote ng alak', 'beer bottle',
  'jar', 'garapon', 'mug', 'tasa', 'plate', 'pinggan', 'plato', 'bowl', 'mangkok',
  'ceramic', 'porcelain', 'porselana', 'mirror', 'light bulb', 'bumbilya',
  'fluorescent', 'eyeglasses', 'salamin sa mata', 'window', 'tile', 'tiles',

  // Rubber, Tela, Leather & Synthetic
  'rubber', 'goma', 'tire', 'gulong', 'slipper', 'tsinelas', 'sandal', 'shoe', 'sapatos',
  'boot', 'rubber band', 'lastiko', 'balloon', 'lobo', 'glove', 'guwantes',
  'cloth', 'tela', 'fabric', 'shirt', 'damit', 'pants', 'pantalon', 'sock', 'medyas',
  'towel', 'tuwalya', 'rag', 'basahan', 'blanket', 'kumot', 'pillow', 'unan',
  'leather', 'katad', 'belt', 'sinturon', 'wallet', 'pitaka', 'backpack', 'bag',
  'sponge', 'espongha', 'foam', 'nylon', 'rope', 'lubid', 'sintetik',

  // Electronics, Batteries & Hazardous / Residual
  'battery', 'baterya', 'charger', 'cable', 'cord', 'earphone', 'headset',
  'phone', 'cellphone', 'laptop', 'mouse', 'keyboard', 'remote', 'calculator',
  'circuit', 'chip', 'flash drive', 'usb', 'cd', 'dvd', 'diaper', 'pampers',
  'napkin', 'sanitary napkin', 'modess', 'whisper', 'facemask', 'mask', 'syringe',
  'paint', 'pintura', 'chemical', 'bleach', 'zonrox', 'detergent', 'soap wrapper',
  'cigarette', 'sigarilyo', 'upos', 'lighter', 'posporo'
];

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState('environment');
  const [counts, setCounts] = useState({ nabubulok: 0, diNabubulok: 0 });
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    async function init() {
      try {
        await tf.ready();
        const loaded = await mobilenet.load({ version: 2, alpha: 1.0 });
        setModel(loaded);
      } catch (e) {
        setCameraError('Hindi ma-load ang AI. I-refresh ang page habang may internet.');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  useEffect(() => {
    let stream = null;
    async function startCamera() {
      setCameraError('');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false
        });
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (e) {
        setCameraError('I-allow ang Camera permission sa browser.');
      }
    }
    startCamera();
    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [facingMode]);

  const speak = (text) => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tl-PH';
    window.speechSynthesis.speak(u);
  };

  // Sinusuri ang kulay sa gitna ng camera para sa natural organic items (gaya ng luya, patatas, dahon)
  const checkOrganicColor = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return false;

    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, 100, 100);

    const imgData = ctx.getImageData(30, 30, 40, 40).data;
    let organicPixels = 0;
    const totalPixels = 40 * 40;

    for (let i = 0; i < imgData.length; i += 4) {
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];

      const isEarthyBrown = r > 85 && g > 60 && b < 115 && r > g && g > b && (r - b) > 22;
      const isNaturalGreen = g > r && g > b && g > 55 && (g - b) > 15;

      if (isEarthyBrown || isNaturalGreen) {
        organicPixels++;
      }
    }

    return organicPixels / totalPixels > 0.32;
  };

  // Universal Classifier (Ginagamit pareho ng Camera Scan at Manual Search)
  const classifyTextAndVision = (rawText, looksOrganic = false) => {
    const text = rawText.toLowerCase();

    const bioMatches = BIO_WORDS.filter((w) => text.includes(w));
    const nonBioMatches = NON_BIO_WORDS.filter((w) => text.includes(w));

    let isBio = false;

    if (nonBioMatches.length > bioMatches.length) {
      isBio = false;
    } else if (bioMatches.length > 0) {
      isBio = true;
    } else if (looksOrganic) {
      isBio = true;
    } else {
      isBio = false;
    }

    return isBio;
  };

  const handleScan = async () => {
    if (!model || !videoRef.current || scanning) return;
    setScanning(true);

    try {
      const predictions = await model.classify(videoRef.current, 5);
      const allLabels = predictions.map((p) => p.className.toLowerCase()).join(' ');
      const topLabel = predictions[0]?.className?.split(',')[0] || 'Basura';
      const looksOrganic = checkOrganicColor();

      const isBio = classifyTextAndVision(allLabels, looksOrganic);

      const finalResult = {
        type: isBio ? 'NABUBULOK' : 'DI-NABUBULOK',
        title: isBio ? '🟢 NABUBULOK' : '🔵 DI-NABUBULOK',
        sack: isBio ? 'Ilagay sa SAKO NG NABUBULOK' : 'Ilagay sa SAKO NG DI-NABUBULOK',
        detected: topLabel
      };

      setResult(finalResult);

      if (isBio) {
        setCounts((p) => ({ ...p, nabubulok: p.nabubulok + 1 }));
        speak('Nabubulok. Ilagay sa sako ng nabubulok.');
      } else {
        setCounts((p) => ({ ...p, diNabubulok: p.diNabubulok + 1 }));
        speak('Di-nabubulok. Ilagay sa sako ng di-nabubulok.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setScanning(false);
    }
  };

  // Instant Search / Type check (hal. i-type ang "luya", "diaper", "karton", "plastic")
  const handleManualSearch = (e) => {
    e.preventDefault();
    if (!searchText.trim()) return;

    const isBio = classifyTextAndVision(searchText, false);
    const finalResult = {
      type: isBio ? 'NABUBULOK' : 'DI-NABUBULOK',
      title: isBio ? '🟢 NABUBULOK' : '🔵 DI-NABUBULOK',
      sack: isBio ? 'Ilagay sa SAKO NG NABUBULOK' : 'Ilagay sa SAKO NG DI-NABUBULOK',
      detected: searchText.trim()
    };

    setResult(finalResult);
    if (isBio) {
      setCounts((p) => ({ ...p, nabubulok: p.nabubulok + 1 }));
      speak(`Nabubulok ang ${searchText}. Ilagay sa sako ng nabubulok.`);
    } else {
      setCounts((p) => ({ ...p, diNabubulok: p.diNabubulok + 1 }));
      speak(`Di-nabubulok ang ${searchText}. Ilagay sa sako ng di-nabubulok.`);
    }
    setSearchText('');
  };

  const flipResult = () => {
    if (!result) return;
    const toBio = result.type !== 'NABUBULOK';
    setResult({
      ...result,
      type: toBio ? 'NABUBULOK' : 'DI-NABUBULOK',
      title: toBio ? '🟢 NABUBULOK' : '🔵 DI-NABUBULOK',
      sack: toBio ? 'Ilagay sa SAKO NG NABUBULOK' : 'Ilagay sa SAKO NG DI-NABUBULOK'
    });
    setCounts((p) => ({
      nabubulok: toBio ? p.nabubulok + 1 : Math.max(0, p.nabubulok - 1),
      diNabubulok: !toBio ? p.diNabubulok + 1 : Math.max(0, p.diNabubulok - 1)
    }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center p-4">
      <canvas ref={canvasRef} className="hidden" />

      <header className="w-full max-w-md flex items-center justify-between py-2 mb-3">
        <div className="flex items-center gap-2">
          <Trash2 className="w-6 h-6 text-emerald-400" />
          <h1 className="text-lg font-bold">Basura Scanner</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setVoiceEnabled(!voiceEnabled)} className="p-2 rounded-full bg-slate-800">
            {voiceEnabled ? <Volume2 className="w-5 h-5 text-emerald-400" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
          </button>
          <button
            onClick={() => setFacingMode((p) => (p === 'environment' ? 'user' : 'environment'))}
            className="p-2 rounded-full bg-slate-800"
          >
            <RefreshCw className="w-5 h-5 text-sky-400" />
          </button>
        </div>
      </header>

      {/* Quick Search Bar para sa kahit anong bagay (Tagalog o English) */}
      <form onSubmit={handleManualSearch} className="w-full max-w-md flex gap-2 mb-3">
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="I-type ang basura (hal. luya, diaper, lata, karton)..."
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-400"
        />
        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-bold text-sm flex items-center gap-1"
        >
          <Search className="w-4 h-4" /> Check
        </button>
      </form>

      <div className="w-full max-w-md grid grid-cols-2 gap-3 mb-3">
        <div className="bg-emerald-950/60 border border-emerald-700/50 rounded-xl p-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-300">Nabubulok</p>
            <p className="text-2xl font-extrabold text-emerald-400">{counts.nabubulok}</p>
          </div>
          <Leaf className="w-7 h-7 text-emerald-400" />
        </div>
        <div className="bg-sky-950/60 border border-sky-700/50 rounded-xl p-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-sky-300">Di-Nabubulok</p>
            <p className="text-2xl font-extrabold text-sky-400">{counts.diNabubulok}</p>
          </div>
          <Recycle className="w-7 h-7 text-sky-400" />
        </div>
      </div>

      <div className="relative w-full max-w-md aspect-[3/4] bg-slate-900 rounded-2xl overflow-hidden border-2 border-slate-800">
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />

        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="w-52 h-52 border-2 border-dashed border-white/60 rounded-2xl" />
        </div>

        {loading && (
          <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center">
            <p className="font-semibold">Nilo-load ang Scanner...</p>
          </div>
        )}

        {cameraError && (
          <div className="absolute inset-0 bg-red-950/90 flex items-center justify-center p-6 text-center">
            <p className="text-sm text-red-200">{cameraError}</p>
          </div>
        )}

        {result && !loading && (
          <div
            className={`absolute bottom-3 left-3 right-3 p-4 rounded-xl border backdrop-blur-md ${
              result.type === 'NABUBULOK'
                ? 'bg-emerald-950/90 border-emerald-400'
                : 'bg-sky-950/90 border-sky-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xl font-black">{result.title}</p>
              <button onClick={flipResult} className="text-[11px] underline opacity-80">
                Mali? Palitan
              </button>
            </div>
            <p className="text-sm font-bold mt-1">{result.sack}</p>
            <p className="text-xs opacity-80 mt-1 capitalize">Item: {result.detected}</p>
          </div>
        )}
      </div>

      <button
        onClick={handleScan}
        disabled={loading || scanning || !!cameraError}
        className="w-full max-w-md mt-4 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 text-slate-950 font-extrabold text-lg flex items-center justify-center gap-2"
      >
        <Camera className="w-6 h-6" />
        {scanning ? 'Sinusuri...' : 'I-SCAN ANG BASURA'}
      </button>
    </div>
  );
}