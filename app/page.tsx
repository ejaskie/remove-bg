'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';

export default function Home() {
  const [appMode, setAppMode] = useState<'ai' | 'edit'>('ai');
  const [stage, setStage] = useState<'drop' | 'working' | 'result'>('drop');
  const [errorMsg, setErrorMsg] = useState('');
  
  const [beforeImg, setBeforeImg] = useState<string | null>(null);
  const [afterImg, setAfterImg] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  
  const [bgColor, setBgColor] = useState('transparent');
  const [size, setSize] = useState('original');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg('');
    const originalUrl = URL.createObjectURL(file);
    setBeforeImg(originalUrl);

    if (appMode === 'edit') {
      setAfterImg(originalUrl);
      setStage('result');
      return;
    }

    setStage('working');
    setProgress(10); // Simulasi loading

    try {
      const formData = new FormData();
      formData.append('image_file', file);

      // Panggil route Next.js kita, BUKAN API Clipdrop secara langsung
      const res = await fetch('/api/remove-bg', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Terjadi kesalahan pada server');
      }

      setProgress(95);
      const blob = await res.blob();
      const resultUrl = URL.createObjectURL(blob);
      setAfterImg(resultUrl);
      setProgress(100);
      setStage('result');
      
    } catch (err: any) {
      setStage('drop');
      setErrorMsg(err.message);
    }
  };

  const handleDownload = () => {
    // Logika penggabungan Canvas untuk warna & crop diletakkan di sini
    // (Sama seperti fungsi processPasFoto pada kode Vanilla JS Anda)
    alert("Tombol unduh ditekan! Anda dapat memindahkan fungsi Canvas ke sini.");
  };

  return (
    <main className="wrap">
      <header>
        <h1>Upload fotonya. <span>Edit</span> sesukanya.</h1>
      </header>

      <div className="stage">
        {/* TAB MODE */}
        {stage === 'drop' && (
          <div className="mode-tabs">
            <button 
              className={`mode-tab ${appMode === 'ai' ? 'active' : ''}`}
              onClick={() => setAppMode('ai')}
            >✂️ Hapus Latar (AI)</button>
            <button 
              className={`mode-tab ${appMode === 'edit' ? 'active' : ''}`}
              onClick={() => setAppMode('edit')}
            >🎨 Edit Pas Foto Saja</button>
          </div>
        )}

        {/* STAGE: DROPZONE */}
        {stage === 'drop' && (
          <div className="dropzone" onClick={() => fileInputRef.current?.click()}>
            <p>{appMode === 'ai' ? 'Jatuhkan foto di sini' : 'Jatuhkan foto transparan Anda'}</p>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              accept="image/png, image/jpeg, image/webp" 
              hidden 
            />
          </div>
        )}

        {/* STAGE: WORKING */}
        {stage === 'working' && (
          <div className="working active">
            <p>Memproses gambar...</p>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }}></div>
            </div>
          </div>
        )}

        {/* STAGE: RESULT */}
        {stage === 'result' && beforeImg && afterImg && (
          <div className="result active">
            <div className="compare">
              {/* Hasil Tanpa Latar (Atau Pas Foto) */}
              <img src={afterImg} style={{ backgroundColor: bgColor }} alt="Hasil" />
            </div>
            
            <div className="edit-tools">
                <button onClick={() => setBgColor('transparent')}>Transparan</button>
                <button onClick={() => setBgColor('#db1514')}>Merah</button>
                <button onClick={() => setBgColor('#0b4ea2')}>Biru</button>
            </div>

            <div className="actions">
              <button onClick={() => setStage('drop')}>Foto Baru</button>
              <button onClick={handleDownload}>Unduh Foto</button>
            </div>
          </div>
        )}
      </div>

      {errorMsg && <div className="error-box active">{errorMsg}</div>}
    </main>
  );
}