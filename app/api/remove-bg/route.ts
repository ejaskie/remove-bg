// app/api/remove-bg/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { Ratelimit } from '@upstash/ratelimit';
import { kv } from '@vercel/kv';

// 1. Inisialisasi Rate Limiter (Maksimal 5 request per 24 jam)
const ratelimit = new Ratelimit({
  redis: kv,
  limiter: Ratelimit.slidingWindow(5, '24 h'),
});

export async function POST(req: NextRequest) {
  try {
    // 2. Ambil IP Address dari Headers untuk identifikasi unik pengguna
    const ip = req.headers.get('x-forwarded-for') ?? '127.0.0.1';

    // 3. Cek Kuota (Rate Limiting)
    const { success } = await ratelimit.limit(`rembag_${ip}`);
    if (!success) {
      return NextResponse.json(
        { error: 'Limit harian tercapai. Anda sudah memproses 5 foto hari ini.' }, 
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const imageFile = formData.get('image_file') as File | null;

    if (!imageFile) {
      return NextResponse.json({ error: 'Tidak ada gambar yang diunggah' }, { status: 400 });
    }

    // 4. Batasi Ukuran File (Size Cap) Maksimal 5MB
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
    if (imageFile.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Ukuran file melebihi batas 5MB.' }, { status: 413 });
    }

    // Mengambil API Key dari environment variable (.env.local / pengaturan Vercel)
    const apiKey = process.env.CLIPDROP_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'API Key belum dikonfigurasi di server' }, { status: 500 });
    }

    // Teruskan FormData ke ClipDrop API
    const clipdropResponse = await fetch('https://clipdrop-api.co/remove-background/v1', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
      },
      body: formData, // FormData sudah berisi imageFile yang divalidasi
    });

    if (!clipdropResponse.ok) {
      const errorText = await clipdropResponse.text();
      return NextResponse.json({ error: `ClipDrop Error: ${errorText}` }, { status: clipdropResponse.status });
    }

    // Ambil hasil gambar dalam bentuk Buffer dan kirim kembali ke Frontend
    const arrayBuffer = await clipdropResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': 'attachment; filename="tanpa-latar.png"',
      },
    });
  } catch (error: unknown) {
    // Penanganan error tanpa menggunakan tipe 'any'
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}