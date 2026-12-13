'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Upload, ImageIcon, Download, Sparkles, ArrowLeft, Loader2, Wand2, CheckCircle2, Image as ImageIconLucide } from 'lucide-react';
import Link from 'next/link';
import { removeBackground, Config } from '@imgly/background-removal';

interface GeneratedImage {
  id: number;
  title: string;
  type: string;
  url: string | null;
  status: 'idle' | 'loading' | 'success' | 'error';
}

const DEFAULT_IMAGES: GeneratedImage[] = [
  { id: 1, title: 'Premium Hero Image', type: 'premium_hero_image', url: null, status: 'idle' },
  { id: 2, title: 'Key Features', type: 'key_features_infographic', url: null, status: 'idle' },
  { id: 3, title: 'Benefits & Use Case', type: 'benefits_and_use_case', url: null, status: 'idle' },
  { id: 4, title: 'Product Details', type: 'detailed_product_infographic', url: null, status: 'idle' },
  { id: 5, title: 'Lifestyle Scene', type: 'premium_lifestyle_image', url: null, status: 'idle' }
];

export default function AiInfographics() {
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [productBlobUrl, setProductBlobUrl] = useState<string | null>(null); // Pure product without BG
  const [images, setImages] = useState<GeneratedImage[]>(DEFAULT_IMAGES);
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [progressText, setProgressText] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const imageUrl = URL.createObjectURL(file);
    setOriginalFile(file);
    setOriginalImage(imageUrl);
    setProductBlobUrl(null);
    setImages(DEFAULT_IMAGES);
  };

  const extractProduct = async (file: File): Promise<string> => {
    setProgressText('Extracting pure product (Local AI)...');
    const config: Config = {
      model: 'isnet',
      output: { format: 'image/png', quality: 1 },
      progress: (key, current, total) => {
        const percent = Math.round((current / total) * 100);
        setAnalysisProgress(percent);
        if (key === 'compute:inference') {
          setProgressText('Removing Background...');
        } else if (key.startsWith('fetch:')) {
          setProgressText(`Downloading AI Model... ${percent}%`);
        }
      }
    };

    const blob = await removeBackground(file, config);
    return URL.createObjectURL(blob);
  };

  // Helper to load image onto canvas
  const loadImage = (url: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  };

  const generateCanvasImage = async (type: string, pureProductUrl: string): Promise<string> => {
    const canvas = canvasRef.current;
    if (!canvas) throw new Error("Canvas not found");
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Context not found");

    // Standard high-res e-commerce size (1:1)
    const width = 1200;
    const height = 1200;
    canvas.width = width;
    canvas.height = height;

    const productImg = await loadImage(pureProductUrl);
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Common Drawing Helpers
    const drawProduct = (x: number, y: number, w: number, h: number, shadow: boolean = true) => {
      if (shadow) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
        ctx.shadowBlur = 40;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 20;
        ctx.drawImage(productImg, x, y, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(productImg, x, y, w, h);
      }
    };

    const drawText = (text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(text, x, y);
    };

    const drawBadge = (text: string, x: number, y: number) => {
      ctx.fillStyle = '#f59e0b'; // Amber
      ctx.beginPath();
      ctx.roundRect(x, y, 220, 60, 30);
      ctx.fill();
      drawText(text, x + 110, y + 40, 'bold 24px sans-serif', 'white', 'center');
    };

    // --- Generate Layout based on Type ---
    
    if (type === 'premium_hero_image') {
      // Light radial gradient background
      const gradient = ctx.createRadialGradient(width/2, height/2, 0, width/2, height/2, width);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(1, '#f1f5f9');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Centered large product
      const scale = Math.min((width * 0.7) / productImg.width, (height * 0.7) / productImg.height);
      const drawW = productImg.width * scale;
      const drawH = productImg.height * scale;
      drawProduct((width - drawW)/2, (height - drawH)/2, drawW, drawH);
      
      // Top left badge
      drawBadge('PREMIUM QUALITY', 50, 50);

    } else if (type === 'key_features_infographic') {
      // Split background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(width/2, 0, width/2, height);

      // Product on the left
      const scale = Math.min((width * 0.45) / productImg.width, (height * 0.7) / productImg.height);
      const drawW = productImg.width * scale;
      const drawH = productImg.height * scale;
      drawProduct(50, (height - drawH)/2, drawW, drawH);

      // Features on the right
      drawText('KEY FEATURES', width/2 + 50, 150, '900 48px sans-serif', '#0f172a');
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(width/2 + 50, 180, 100, 8);

      const features = [
        { title: 'Durable Build', desc: 'Made with premium quality materials.' },
        { title: 'Ergonomic Design', desc: 'Designed for comfort and daily use.' },
        { title: 'High Performance', desc: 'Reliable output in all conditions.' },
      ];

      features.forEach((f, idx) => {
        const yBase = 350 + (idx * 200);
        // Icon placeholder (circle)
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(width/2 + 90, yBase, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fcd34d';
        ctx.lineWidth = 4;
        ctx.stroke();
        
        drawText(f.title, width/2 + 150, yBase - 5, 'bold 32px sans-serif', '#1e293b');
        drawText(f.desc, width/2 + 150, yBase + 35, 'normal 24px sans-serif', '#64748b');
      });

    } else if (type === 'benefits_and_use_case') {
      ctx.fillStyle = '#0f172a'; // Dark background
      ctx.fillRect(0, 0, width, height);
      
      // Abstract background element
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(width/2, height/2 + 100, width * 0.6, 0, Math.PI * 2);
      ctx.fill();

      // Title
      drawText('WHY CHOOSE THIS?', width/2, 120, '900 56px sans-serif', 'white', 'center');

      // Product in center
      const scale = Math.min((width * 0.4) / productImg.width, (height * 0.5) / productImg.height);
      const drawW = productImg.width * scale;
      const drawH = productImg.height * scale;
      drawProduct((width - drawW)/2, (height - drawH)/2 + 50, drawW, drawH);

      // Benefits around
      drawText('✓ Long Lasting', 200, 300, 'bold 28px sans-serif', '#fcd34d', 'left');
      drawText('✓ Daily Utility', 200, 900, 'bold 28px sans-serif', '#fcd34d', 'left');
      drawText('✓ Premium Feel', width - 200, 300, 'bold 28px sans-serif', '#fcd34d', 'right');
      drawText('✓ 100% Secure', width - 200, 900, 'bold 28px sans-serif', '#fcd34d', 'right');

    } else if (type === 'detailed_product_infographic') {
      // Blueprint/Technical style
      ctx.fillStyle = '#e0f2fe'; // Light blue
      ctx.fillRect(0, 0, width, height);
      
      // Grid lines
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1;
      for (let i = 0; i < width; i += 50) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(width, i); ctx.stroke();
      }

      drawText('PRODUCT DIMENSIONS & DETAILS', 50, 100, '800 40px sans-serif', '#0369a1');

      // Product center
      const scale = Math.min((width * 0.5) / productImg.width, (height * 0.5) / productImg.height);
      const drawW = productImg.width * scale;
      const drawH = productImg.height * scale;
      drawProduct((width - drawW)/2, (height - drawH)/2, drawW, drawH, false);

      // Draw fake dimension lines
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 3;
      
      // Width line (bottom)
      const yBottom = (height + drawH)/2 + 40;
      ctx.beginPath(); ctx.moveTo((width - drawW)/2, yBottom); ctx.lineTo((width + drawW)/2, yBottom); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((width - drawW)/2, yBottom - 10); ctx.lineTo((width - drawW)/2, yBottom + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((width + drawW)/2, yBottom - 10); ctx.lineTo((width + drawW)/2, yBottom + 10); ctx.stroke();
      drawText('Compact Size', width/2, yBottom + 40, 'bold 24px sans-serif', '#0284c7', 'center');

    } else if (type === 'premium_lifestyle_image') {
      // Aesthetic gradient simulating a scene/light
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#fdfbfb');
      gradient.addColorStop(1, '#ebedee');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Fake podium
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(width/2, height * 0.8, 400, 100, 0, 0, 2 * Math.PI);
      ctx.fill();

      // Product on podium
      const scale = Math.min((width * 0.6) / productImg.width, (height * 0.6) / productImg.height);
      const drawW = productImg.width * scale;
      const drawH = productImg.height * scale;
      
      // Base shadow
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.ellipse(width/2, height * 0.8, drawW/2.5, 40, 0, 0, 2 * Math.PI);
      ctx.fill();

      drawProduct((width - drawW)/2, height * 0.8 - drawH + 30, drawW, drawH, false);
    }

    return canvas.toDataURL('image/png', 0.9);
  };

  const generateAll = async () => {
    if (!originalFile) return;

    setIsAnalyzing(true);
    setAnalysisProgress(0);

    try {
      let pureUrl = productBlobUrl;
      // 1. Extract Background if not already done
      if (!pureUrl) {
        pureUrl = await extractProduct(originalFile);
        setProductBlobUrl(pureUrl);
      }

      setProgressText('Rendering Premium Infographics...');
      setAnalysisProgress(100);

      // 2. Generate Canvas Images
      for (let i = 0; i < images.length; i++) {
        setImages(prev => prev.map((img, idx) => idx === i ? { ...img, status: 'loading' } : img));
        
        // Small delay to allow UI to update
        await new Promise(r => setTimeout(r, 100));
        
        const generatedDataUrl = await generateCanvasImage(images[i].type, pureUrl);
        
        setImages(prev => prev.map((img, idx) => idx === i ? { 
          ...img, 
          status: 'success', 
          url: generatedDataUrl 
        } : img));
      }
    } catch (error) {
      console.error("Generation failed:", error);
      alert("Failed to generate images. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateSingle = async (index: number) => {
    if (!originalFile) return;
    
    let pureUrl = productBlobUrl;
    if (!pureUrl) {
      setIsAnalyzing(true);
      pureUrl = await extractProduct(originalFile);
      setProductBlobUrl(pureUrl);
      setIsAnalyzing(false);
    }

    setImages(prev => prev.map((img, idx) => idx === index ? { ...img, status: 'loading' } : img));
    
    try {
      const generatedDataUrl = await generateCanvasImage(images[index].type, pureUrl);
      setImages(prev => prev.map((img, idx) => idx === index ? { 
        ...img, 
        status: 'success', 
        url: generatedDataUrl 
      } : img));
    } catch (e) {
      console.error(e);
      setImages(prev => prev.map((img, idx) => idx === index ? { ...img, status: 'error' } : img));
    }
  };

  const downloadImage = (url: string, title: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `KhataHisab-${title.replace(/\s+/g, '-')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-10">
      {/* Hidden canvas for drawing */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-14 items-center">
            <div className="flex items-center gap-3">
              <Link href="/" className="p-1.5 -ml-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-2">
                <div className="bg-gradient-to-br from-amber-500 to-orange-500 p-1.5 rounded-lg text-white shadow-sm shadow-amber-200">
                  <Wand2 className="w-4 h-4" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-slate-900 leading-tight">AI Product Infographics</h1>
                  <p className="text-[10px] text-slate-500 font-medium">Generate 5 Premium E-Commerce Images</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {!originalImage ? (
          <div className="max-w-3xl mx-auto mt-10">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-black text-slate-800 mb-4">Generate Pro Product Images</h2>
              <p className="text-slate-500 text-sm">Upload one clear product photo and our AI will generate a complete set of premium Amazon/Flipkart ready infographic images.</p>
            </div>

            <label className="flex flex-col items-center justify-center w-full h-80 border-3 border-dashed border-amber-300 rounded-3xl cursor-pointer bg-white hover:bg-amber-50/50 transition-all shadow-sm group">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <div className="w-20 h-20 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Upload className="w-10 h-10" />
                </div>
                <p className="mb-2 text-xl font-bold text-slate-700">Click to upload product image</p>
                <p className="text-sm text-slate-500 font-medium">or drag and drop</p>
              </div>
              <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
            </label>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            
            {/* Header / Controls */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-6">
              <div className="w-32 h-32 bg-slate-100 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                <img src={originalImage} className="w-full h-full object-cover" alt="Original Product" />
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-bold text-slate-800">Ready to Generate</h3>
                <p className="text-sm text-slate-500 mt-1">We will generate 5 premium images while keeping your product exactly the same.</p>
                
                {isAnalyzing && (
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-bold text-amber-600 mb-1">
                      <span>{progressText}</span>
                      <span>{analysisProgress}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 transition-all duration-300" style={{ width: `${analysisProgress}%` }}></div>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="shrink-0 w-full md:w-auto flex flex-col gap-2">
                <button 
                  onClick={generateAll}
                  disabled={isAnalyzing}
                  className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-6 rounded-xl shadow-lg shadow-amber-200 transition-all disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5" /> 
                  {images.some(i => i.status === 'success') ? 'Regenerate All' : 'Generate All Images'}
                </button>
                <button 
                   onClick={() => { setOriginalFile(null); setOriginalImage(null); }}
                   className="w-full text-sm font-bold text-slate-500 hover:text-slate-800 py-2"
                >
                  Upload Different Image
                </button>
              </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {images.map((img, index) => (
                <div key={img.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col group">
                  <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div>
                      <span className="text-[10px] font-black uppercase text-amber-600 tracking-wider">Image {img.id}</span>
                      <h4 className="font-bold text-slate-800 text-sm">{img.title}</h4>
                    </div>
                    {img.status === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                  </div>
                  
                  <div className="aspect-[4/5] bg-slate-100 relative flex items-center justify-center p-4 checkerboard-bg">
                    {img.status === 'idle' && (
                       <ImageIconLucide className="w-12 h-12 text-slate-300" />
                    )}
                    {img.status === 'loading' && (
                       <div className="flex flex-col items-center gap-3">
                         <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                         <span className="text-xs font-bold text-slate-500">Generating...</span>
                       </div>
                    )}
                    {img.status === 'success' && img.url && (
                       <img src={img.url} className="w-full h-full object-contain rounded-lg shadow-sm" alt={img.title} />
                    )}
                  </div>

                  <div className="p-3 mt-auto border-t border-slate-100 bg-white">
                    {img.status === 'success' ? (
                      <div className="flex gap-2">
                        <button onClick={() => downloadImage(img.url!, img.title)} className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-700 transition-colors">
                          <Download className="w-3.5 h-3.5" /> Save
                        </button>
                        <button onClick={() => generateSingle(index)} className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-amber-50 hover:bg-amber-100 rounded-lg text-xs font-bold text-amber-700 transition-colors">
                          <Wand2 className="w-3.5 h-3.5" /> Redo
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => generateSingle(index)} disabled={isAnalyzing} className="w-full flex items-center justify-center gap-1.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 disabled:opacity-50 transition-colors">
                        Generate This Only
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

          </div>
        )}
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .checkerboard-bg {
          background-image: linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%);
          background-size: 20px 20px;
          background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
        }
      `}} />
    </div>
  );
}
