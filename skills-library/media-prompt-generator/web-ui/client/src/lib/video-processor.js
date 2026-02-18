export class VideoProcessor {
    constructor(maxFrames = 10, targetWidth = 512) {
        this.maxFrames = maxFrames;
        this.targetWidth = targetWidth;
    }

    async extractFrames(videoFile) {
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            const frames = [];
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            const url = URL.createObjectURL(videoFile);
            video.src = url;
            video.muted = true;
            video.playsInline = true;

            video.onloadedmetadata = async () => {
                const duration = video.duration;
                // Calculate sampling interval
                // We want 'maxFrames' evenly distributed
                const interval = duration / (this.maxFrames + 1); 
                
                // Set canvas size (maintain aspect ratio)
                const aspectRatio = video.videoWidth / video.videoHeight;
                canvas.width = this.targetWidth;
                canvas.height = this.targetWidth / aspectRatio;

                try {
                    for (let i = 1; i <= this.maxFrames; i++) {
                        const time = interval * i;
                        await this.seekToTime(video, time);
                        
                        // Draw to canvas
                        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                        
                        // Get base64
                        const base64 = canvas.toDataURL('image/jpeg', 0.7); // 0.7 quality to reduce size
                        frames.push(base64);
                    }
                    resolve(frames);
                } catch (err) {
                    reject(err);
                } finally {
                    URL.revokeObjectURL(url);
                    video.remove();
                }
            };

            video.onerror = (e) => reject(new Error("Failed to load video"));
        });
    }

    seekToTime(video, time) {
        return new Promise((resolve) => {
            const onSeeked = () => {
                video.removeEventListener('seeked', onSeeked);
                resolve();
            };
            video.addEventListener('seeked', onSeeked);
            video.currentTime = time;
        });
    }
}
