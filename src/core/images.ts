export async function compressImage(
    file: File,
    maxWidth = 1800,
    quality = 0.8
): Promise<File> {
    if (!file.type.startsWith("image/")) return file;

    // Can only use Native Canvas Compression in a browser Context. Bypass if running on a server.
    if (typeof window === 'undefined') return file;

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let { width, height } = img;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");
                if (!ctx) return resolve(file);

                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob(
                    (blob) => {
                        if (blob) {
                            const newFile = new File([blob], file.name, {
                                type: "image/jpeg",
                                lastModified: Date.now(),
                            });
                            resolve(newFile);
                        } else {
                            resolve(file);
                        }
                    },
                    "image/jpeg",
                    quality
                );
            };
            img.onerror = () => reject(new Error("Failed to load image for compression"));
            if (e.target?.result && typeof e.target.result === "string") {
                img.src = e.target.result;
            }
        };
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
    });
}

export function fileToBase64(file: File): Promise<string> {
    if (typeof window === 'undefined') {
        return Promise.reject(new Error("Browser environment required for FileReader"));
    }
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
    });
}
