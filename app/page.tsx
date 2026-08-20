/* eslint-disable @next/next/no-img-element */
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

export default function Home() {
  const [appMode, setAppMode] = useState<'ai' | 'edit'>('ai');
  const [stage, setStage] = useState<'drop' | 'working' | 'result'>('drop');
  const [errorMsg, setErrorMsg] = useState('');
  
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [beforeImg, setBeforeImg] = useState<string | null>(null);
  const [afterImg, setAfterImg] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  
  const [bgColor, setBgColor] = useState('transparent');
  const [size, setSize] = useState('original');
  const [showModal, setShowModal] = useState(false);
  
  // Slider State
  const [splitPct, setSplitPct] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const compareRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- LOGIKA UPLOAD & API ---
  const handleFileUpload = async (file: File) => {
    if (!file) return;
    setErrorMsg('');
    setBgColor('transparent');
    setSize('original');
    setOriginalFile(file);

    const originalUrl = URL.createObjectURL(file);
    setBeforeImg(originalUrl);

    if (appMode === 'edit') {
      setAfterImg(originalUrl);
      setStage('result');
      return;
    }

    // Mode AI
    setStage('working');
    setSplitPct(50);
    let simProgress = 10;
    setProgress(simProgress);
    
    const interval = setInterval(() => {
      simProgress += (90 - simProgress) * 0.05;
      setProgress(simProgress);
    }, 300);

    try {
      const formData = new FormData();
      formData.append('image_file', file);

      const res = await fetch('/api/remove-bg', {
        method: 'POST',
        body: formData,
      });

      clearInterval(interval);

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Gagal terhubung ke server' }));
        throw new Error(errorData.error || `HTTP Error ${res.status}`);
      }

      setProgress(95);
      const blob = await res.blob();
      const resultUrl = URL.createObjectURL(blob);
      setAfterImg(resultUrl);
      setProgress(100);
      setStage('result');
      
    } catch (err: unknown) {
      clearInterval(interval);
      setStage('drop');
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Terjadi kesalahan yang tidak diketahui');
      }
    }
  };

  // --- LOGIKA CANVAS (CROP & WARNA) ---
  const processCanvas = async (blobUrl: string, targetColor: string, targetSize: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(blobUrl);

        let canvasW = img.width;
        const canvasH = img.height; 

        if (targetSize === '3x4') canvasW = Math.round(canvasH * (3 / 4));
        else if (targetSize === '4x6') canvasW = Math.round(canvasH * (4 / 6));
        else if (targetSize === '4x5') canvasW = Math.round(canvasH * (4 / 5));

        canvas.width = canvasW;
        canvas.height = canvasH;

        if (targetColor !== 'transparent') {
          ctx.fillStyle = targetColor;
          ctx.fillRect(0, 0, canvasW, canvasH);
        } else {
          ctx.clearRect(0, 0, canvasW, canvasH);
        }

        const scale = Math.max(canvasW / img.width, canvasH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const drawX = (canvasW - drawW) / 2;
        const drawY = (canvasH - drawH) / 2;

        ctx.drawImage(img, drawX, drawY, drawW, drawH);

        const mimeType = targetColor === 'transparent' ? 'image/png' : 'image/jpeg';
        canvas.toBlob((blob) => {
          if (blob) resolve(URL.createObjectURL(blob));
          else resolve(blobUrl);
        }, mimeType, targetColor === 'transparent' ? undefined : 0.95);
      };
      img.src = blobUrl;
    });
  };

  // --- LOGIKA UNDUH ---
  const executeDownload = async () => {
    if (!afterImg || !originalFile) return;
    
    let finalUrl = afterImg;
    let finalName = `rembag-${originalFile.name.replace(/\.[^.]+$/, '')}.png`;

    if (bgColor !== 'transparent' || size !== 'original') {
      finalUrl = await processCanvas(afterImg, bgColor, size);
      if (bgColor !== 'transparent') finalName = finalName.replace('.png', '.jpg');
    }

    const a = document.createElement('a');
    a.href = finalUrl;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setShowModal(false);
  };

  // --- LOGIKA SLIDER DRAG ---
  const handleMove = useCallback((clientX: number) => {
    if (!isDragging || !compareRef.current) return;
    const rect = compareRef.current.getBoundingClientRect();
    let pct = ((clientX - rect.left) / rect.width) * 100;
    pct = Math.min(98, Math.max(2, pct));
    setSplitPct(pct);
  }, [isDragging]);

  useEffect(() => {
    const onMouseUp = () => setIsDragging(false);
    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX);
    const onTouchMove = (e: TouchEvent) => handleMove(e.touches[0].clientX);
    
    if (isDragging) {
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('touchend', onMouseUp);
      window.addEventListener('touchmove', onTouchMove);
    }
    return () => {
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchend', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [isDragging, handleMove]); 

  return (
    <div className="wrap">
      <header>
        <div className="eyebrow">Studio Foto Digital</div>
        <h1>Upload fotonya. <span>Edit</span> sesukanya.</h1>
        <p className="sub">Didukung AI untuk menghapus latar, dan Editor Studio bawaan untuk membuat pas foto formal dalam hitungan detik.</p>

        {/* TOMBOL SAWERIA HEADER KEMBALI */}
        <a href="https://saweria.co/ejaskie" target="_blank" rel="noopener noreferrer" className="saweria-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8h1a4 4 0 0 1 0 8h-1"></path>
            <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path>
            <line x1="6" y1="1" x2="6" y2="4"></line>
            <line x1="10" y1="1" x2="10" y2="4"></line>
            <line x1="14" y1="1" x2="14" y2="4"></line>
          </svg>
          Dukung REMBAG
        </a>
      </header>

      <div className="stage">
        {stage === 'drop' && (
          <div className="mode-tabs" style={{ display: 'flex' }}>
            <button className={`mode-tab ${appMode === 'ai' ? 'active' : ''}`} onClick={() => setAppMode('ai')}>✂️ Hapus Latar (AI)</button>
            <button className={`mode-tab ${appMode === 'edit' ? 'active' : ''}`} onClick={() => setAppMode('edit')}>🎨 Edit Pas Foto Saja</button>
          </div>
        )}

        <div className="corner tl"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5"/></svg></div>
        <div className="corner tr"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5"/></svg></div>
        <div className="corner bl"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5"/></svg></div>
        <div className="corner br"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5"/></svg></div>

        <div className="dropzone" style={{ display: stage === 'drop' ? 'flex' : 'none' }} onClick={() => fileInputRef.current?.click()}>
          <div className="drop-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M12 16V4M12 4L7 9M12 4l5 5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="drop-title">{appMode === 'ai' ? 'Jatuhkan foto di sini' : 'Jatuhkan foto transparan Anda'}</div>
          <div className="drop-hint" dangerouslySetInnerHTML={{ __html: appMode === 'edit' ? 'atau <b>klik untuk memilih file</b> — Khusus PNG (tanpa latar)' : 'atau <b>klik untuk memilih file</b> — JPG, PNG, atau WEBP' }} />
          <input type="file" ref={fileInputRef} onChange={(e) => { if (e.target.files?.[0]) handleFileUpload(e.target.files[0]); }} accept="image/png, image/jpeg, image/webp" hidden />
        </div>

        <div className={`working ${stage === 'working' ? 'active' : ''}`}>
          <div className="spinner"></div>
          <div className="working-label">Memproses gambar...</div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress}%` }}></div>
          </div>
        </div>

        <div className={`result ${stage === 'result' ? 'active' : ''}`}>
          <div 
            className="compare" 
            ref={compareRef}
            style={{ '--split': `${splitPct}%` } as React.CSSProperties}
            onClick={(e) => { if (appMode === 'ai' && !isDragging) handleMove(e.clientX); }}
          >
            {afterImg && <img src={afterImg} className="after-layer" style={{ backgroundColor: bgColor }} alt="Hasil" />}
            {appMode === 'ai' && beforeImg && (
              <>
                <img src={beforeImg} className="before-layer" alt="Asli" />
                <div className="slider-handle" onMouseDown={() => setIsDragging(true)} onTouchStart={() => setIsDragging(true)}></div>
                <div className="tag before">Asli</div>
              </>
            )}
            <div className="tag after">{appMode === 'ai' ? 'Tanpa Latar' : 'Pratinjau'}</div>
          </div>

          <div className="edit-tools">
            <div className="tool-group">
              <label>1. Latar Belakang</label>
              <div className="tool-options">
                <button className={`tool-btn ${bgColor === 'transparent' ? 'active' : ''}`} onClick={() => setBgColor('transparent')}>Transparan</button>
                <button className={`tool-btn btn-red ${bgColor === '#db1514' ? 'active' : ''}`} onClick={() => setBgColor('#db1514')}>Merah</button>
                <button className={`tool-btn btn-blue ${bgColor === '#0b4ea2' ? 'active' : ''}`} onClick={() => setBgColor('#0b4ea2')}>Biru</button>
              </div>
            </div>
            <div className="tool-group">
              <label>2. Rasio Potong (Otomatis)</label>
              <div className="tool-options">
                <button className={`tool-btn ${size === 'original' ? 'active' : ''}`} onClick={() => setSize('original')}>Asli</button>
                <button className={`tool-btn ${size === '3x4' ? 'active' : ''}`} onClick={() => setSize('3x4')}>3x4</button>
                <button className={`tool-btn ${size === '4x6' ? 'active' : ''}`} onClick={() => setSize('4x6')}>4x6</button>
                <button className={`tool-btn ${size === '4x5' ? 'active' : ''}`} onClick={() => setSize('4x5')}>4x5</button>
              </div>
            </div>
          </div>

          <div className="actions">
            <div className="meta">{originalFile?.name} {size !== 'original' ? `· Rasio ${size}` : ''}</div>
            <div className="btn-group">
              <button className="action" onClick={() => { setStage('drop'); setBeforeImg(null); setAfterImg(null); }}>Foto Baru</button>
              <button className="action primary" onClick={() => setShowModal(true)}>Unduh Foto</button>
            </div>
          </div>
        </div>
      </div>

      <div className={`error-box ${errorMsg ? 'active' : ''}`}>{errorMsg}</div>

      {/* HUBUNGI ADMIN & FOOTER KEMBALI */}
      <div className="contact-admin">
        <p>Aplikasi error atau kuota AI habis?</p>
        <a href="https://wa.me/6289694309642" target="_blank" rel="noopener noreferrer" className="wa-btn">
          <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
          </svg>
          Hubungi Admin
        </a>
      </div>

      <footer>DIPROSES MENGGUNAKAN SERVER CLIPDROP API</footer>

      {/* MODAL UNDUH (SAWERIA KEMBALI) */}
      <div className={`modal-overlay ${showModal ? 'active' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
        <div className="modal-content">
          <button className="close-modal" onClick={() => setShowModal(false)}>&times;</button>
          <h3>Terima Kasih Telah Menggunakan REMBAG!</h3>
          <p>Foto Anda sedang disiapkan. Jika aplikasi ini membantu, mohon pertimbangkan untuk mendukung kami agar server AI ini tetap hidup dan gratis untuk semua orang. ☕</p>
          <div className="modal-actions">
            <a href="https://saweria.co/ejaskie" target="_blank" rel="noopener noreferrer" className="action primary saweria-modal-btn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8h1a4 4 0 0 1 0 8h-1"></path>
                <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path>
                <line x1="6" y1="1" x2="6" y2="4"></line>
                <line x1="10" y1="1" x2="10" y2="4"></line>
                <line x1="14" y1="1" x2="14" y2="4"></line>
              </svg>
              Dukung via Saweria
            </a>
            <button className="action" id="finalDownloadBtn" onClick={executeDownload}>Selesaikan & Unduh Foto</button>
          </div>
        </div>
      </div>
    </div>
  );
}