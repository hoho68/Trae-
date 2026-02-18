const sk = "TVRoaU9EZ3lNbVE0WWpoaE5HTmlaamt6WWpJeU16Wm1OVFV3Wm1GallUaw==";

console.log("Original:", sk);

try {
    const decoded1 = Buffer.from(sk, 'base64').toString('utf-8');
    console.log("Decoded 1 (UTF-8):", decoded1);
    
    try {
        const decoded2 = Buffer.from(decoded1, 'base64').toString('utf-8');
        console.log("Decoded 2 (UTF-8):", decoded2);
    } catch (e) {
        console.log("Decoded 2 failed (not base64)");
    }
} catch (e) {
    console.log("Decoded 1 failed");
}