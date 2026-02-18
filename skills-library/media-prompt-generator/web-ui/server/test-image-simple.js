import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { submitImageTask, pollImageTask } from '../../src/image-generation.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Explicitly load .env files
console.log("Loading ENV...");
try {
    dotenv.config({ path: path.join(currentDir, '.env'), override: true });
} catch(e) {}

// ROOT KEYS PROVIDED BY USER
const rawAK = process.env.VOLC_ACCESSKEY || "YOUR_VOLCENGINE_ACCESS_KEY";
const rawSK = process.env.VOLC_SECRETKEY || "YOUR_VOLCENGINE_SECRET_KEY";

// Helper to decode Base64
const decode = (str) => {
    try { return Buffer.from(str, 'base64').toString('utf-8'); } catch (e) { return null; }
};

// SK Variants
const skVariants = [
    // 1. Raw string
    { name: "Raw", val: rawSK },
    // 2. Decoded to string (e.g. "NWIy...")
    { name: "Decoded Once", val: decode(rawSK) },
    // 3. Double Decoded to Hex String ("5b2f...")
    { name: "Double Decoded HexString", val: decode(decode(rawSK)) },
    // 4. Double Decoded Buffer (Raw Bytes of the Hex)
    // If "5b2f..." is hex representation of key, then Buffer.from("5b2f...", 'hex') is the key
    { name: "Double Decoded Hex Buffer", val: Buffer.from(decode(decode(rawSK)) || '', 'hex') },
    // 5. Decoded Buffer (Buffer of "NWIy...") - Unlikely
    { name: "Decoded Buffer", val: Buffer.from(rawSK, 'base64') }
];

// AK Variants
// We strongly suspect Raw AK is the correct ID based on previous "SignatureDoesNotMatch"
const akVariants = [
    { name: "Raw", val: rawAK },
    // Just in case, try Decoded AK
    { name: "Decoded AK", val: "AKLT" + decode(rawAK.substring(4)) }
];

async function runTest() {
    console.log("--- Starting Brute Force ROOT Key Test ---");
    const prompt = "A futuristic cyberpunk city with neon lights and rain, highly detailed, 8k resolution.";

    for (const akVar of akVariants) {
        if (!akVar.val) continue;
        for (const skVar of skVariants) {
            if (!skVar.val) continue;
            // Skip empty buffers
            if (Buffer.isBuffer(skVar.val) && skVar.val.length === 0) continue;

            console.log(`\nTesting Combination: AK=[${akVar.name}] SK=[${skVar.name}]`);
            
            // Set env vars for this attempt
            process.env.VOLC_ACCESSKEY = akVar.val;
            process.env.VOLC_SECRETKEY = skVar.val;

            try {
                const taskId = await submitImageTask({ prompt });
                console.log(`✅ SUCCESS! Task Submitted! ID: ${taskId}`);
                console.log(`🎉 Correct Combination Found: AK=${akVar.name}, SK=${skVar.name}`);
                
                // If SK is buffer, we need to know how to store it in .env
                // .env only supports strings. If it's buffer, we might need to store Hex or Base64 and decode in app.
                if (Buffer.isBuffer(skVar.val)) {
                    console.log(`SK Buffer Hex: ${skVar.val.toString('hex')}`);
                    console.log(`SK Buffer Base64: ${skVar.val.toString('base64')}`);
                } else {
                    console.log(`SK String: ${skVar.val}`);
                }
                return; // Stop on first success
            } catch (error) {
                console.log(`❌ Failed: ${error.message}`);
            }
        }
    }
    console.log("\n❌ All combinations failed.");
}

runTest();