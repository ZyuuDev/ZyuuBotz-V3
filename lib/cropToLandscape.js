import sharp from 'sharp';

async function cropToLandscape(inputPath, outputPath) {
  try {
    // Baca metadata gambar untuk mendapatkan dimensi
    const metadata = await sharp(inputPath).metadata();
    const width = metadata.width;
    const height = metadata.height;

    // Hitung rasio 16:9
    const targetAspectRatio = 16 / 9;
    let cropWidth, cropHeight, left, top;

    if (width / height > targetAspectRatio) {
      // Gambar lebih lebar, crop sisi kiri dan kanan
      cropHeight = height;
      cropWidth = Math.round(height * targetAspectRatio);
      left = Math.round((width - cropWidth) / 2);
      top = 0;
    } else {
      // Gambar lebih tinggi, crop sisi atas dan bawah
      cropWidth = width;
      cropHeight = Math.round(width / targetAspectRatio);
      left = 0;
      top = Math.round((height - cropHeight) / 2);
    }

    // Terapkan cropping dan simpan hasilnya
    await sharp(inputPath)
      .extract({ width: cropWidth, height: cropHeight, left, top })
      .toFile(outputPath);

    console.log(`Gambar berhasil dipotong dan disimpan di: ${outputPath}`);
  } catch (error) {
    console.error('Terjadi kesalahan:', error.message);
  }
}

export default cropToLandscape;