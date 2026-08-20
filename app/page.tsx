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
        const canvasH = img.height; // Diperbaiki: menggunakan const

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
  // Diperbaiki: dibungkus dengan useCallback agar aman digunakan dalam useEffect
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
  }, [isDragging, handleMove]); // Diperbaiki: menambahkan handleMove ke dependency array

  return (
    <div className="wrap">
      <header>
        <div className="eyebrow">Studio Foto Digital</div>
        <h1>Upload fotonya. <span>Edit</span> sesukanya.</h1>
        <p className="sub">Didukung AI untuk menghapus latar, dan Editor Studio bawaan untuk membuat pas foto formal dalam hitungan detik.</p>
      </header>

      <div className="stage">
        {stage === 'drop' && (
          <div className="mode-tabs" style={{ display: 'flex' }}>
            <button className={`mode-tab ${appMode === 'ai' ? 'active' : ''}`} onClick={() => setAppMode('ai')}>✂️ Hapus Latar (AI)</button>
            <button className={`mode-tab ${appMode === 'edit' ? 'active' : ''}`} onClick={() => setAppMode('edit')}>🎨 Edit Pas Foto Saja</button>
          </div>
        )}

        <div className="corner tl"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5" /></svg></div>
        <div className="corner tr"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5" /></svg></div>
        <div className="corner bl"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5" /></svg></div>
        <div className="corner br"><svg viewBox="0 0 16 16" fill="none"><path d="M0 0H16M0 0V16" stroke="currentColor" strokeWidth="1.5" /></svg></div>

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

      {/* MODAL UNDUH */}
      <div className={`modal-overlay ${showModal ? 'active' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
        <div className="modal-content">
          <button className="close-modal" onClick={() => setShowModal(false)}>&times;</button>
          <h3>Satu Langkah Lagi!</h3>
          <p>Jika aplikasi ini membantu, mohon pertimbangkan untuk mendukung server kami agar tetap gratis.</p>
          <div className="modal-actions">
            <button className="action primary" onClick={executeDownload}>Selesaikan & Unduh Foto</button>
          </div>
        </div>
      </div>
    </div>
  );
}