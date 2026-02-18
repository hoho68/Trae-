import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { submitImageTask, pollImageTask } from '../../src/image-generation.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// HARDCODED KEYS (IAM) - 需要从环境变量或 .env 文件提供
const rawAK = process.env.VOLC_ACCESSKEY || "YOUR_VOLCENGINE_ACCESS_KEY";
const rawSK = process.env.VOLC_SECRETKEY || "YOUR_VOLCENGINE_SECRET_KEY";

// Helpers
const decode = (str) => {
    try { return Buffer.from(str, 'base64').toString('utf-8'); } catch (e) { return null; }
};

// SK Variants
const skVariants = [
    // 1. Raw string (failed before)
    { name: "Raw", val: rawSK },
    // 2. Decoded to string (e.g. "M3hi...")
    { name: "Decoded String", val: decode(rawSK) },
    // 3. Double Decoded to Hex String ("31b8...")
    { name: "Double Decoded HexString", val: decode(decode(rawSK)) },
    // 4. Double Decoded RAW BUFFER (Maybe SDK handles Buffer?)
    { name: "Double Decoded Buffer", val: Buffer.from(decode(rawSK) || '', 'base64') },
];

// AK Variants
// We know Raw AK triggered "SignatureDoesNotMatch", so it's the correct ID.
// But maybe it's Base64 of the real ID?
const akVariants = [
    { name: "Raw", val: rawAK },
    // Try decoded AK (AKLT + Hex) just in case previous InvalidAccessKey was a fluke
    { name: "Decoded AK", val: "AKLT" + decode(rawAK.substring(4)) }
];

async function runTest() {
    console.log("--- Starting Brute Force SK Format Test ---");
    const prompt = "A futuristic cyberpunk city with neon lights and rain, highly detailed, 8k resolution.";

    for (const akVar of akVariants) {
        if (!akVar.val) continue;
        for (const skVar of skVariants) {
            if (!skVar.val) continue;

            console.log(`\nTesting Combination: AK=[${akVar.name}] SK=[${skVar.name}]`);
            // Set env vars for this attempt
            process.env.VOLC_ACCESSKEY = akVar.val;
            process.env.VOLC_SECRETKEY = skVar.val; // SDK might take Buffer here?

            try {
                // If val is buffer, convert to string? No, let's see if SDK accepts it.
                // If SDK expects string, Buffer.toString() is called implicitly?
                
                const taskId = await submitImageTask({ prompt });
                console.log(`✅ SUCCESS! Task Submitted! ID: ${taskId}`);
                console.log(`🎉 Correct Combination Found: AK=${akVar.name}, SK=${skVar.name}`);
                return; // Stop on first success
            } catch (error) {
                console.log(`❌ Failed: ${error.message}`);
            }
        }
    }
    console.log("\n❌ All combinations failed.");
}

runTest();