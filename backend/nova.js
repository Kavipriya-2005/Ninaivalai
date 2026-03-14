import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import dotenv from "dotenv";
dotenv.config({ path: "../.env" });

const client = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// ── Text: Nova Lite ───────────────────────────────────────────────────────────
export async function callNova(prompt, system = "", maxTokens = 1200) {
  const input = {
    modelId: "amazon.nova-lite-v1:0",
    messages: [{ role: "user", content: [{ text: prompt }] }],
    inferenceConfig: { maxTokens, temperature: 0.7 },
  };
  if (system) input.system = [{ text: system }];
  const response = await client.send(new ConverseCommand(input));
  return response.output?.message?.content?.[0]?.text || "";
}

// ── Multi-turn messages array: Nova Lite ─────────────────────────────────────
export async function callNovaMessages(messages, system = "", maxTokens = 1200) {
  const formatted = messages.map((m) => ({
    role: m.role,
    content: [{ text: m.content }],
  }));
  const input = {
    modelId: "amazon.nova-lite-v1:0",
    messages: formatted,
    inferenceConfig: { maxTokens, temperature: 0.7 },
  };
  if (system) input.system = [{ text: system }];
  const response = await client.send(new ConverseCommand(input));
  return response.output?.message?.content?.[0]?.text || "";
}

// ── Multimodal image: Nova Pro ────────────────────────────────────────────────
export async function callNovaVision(imageBase64, mediaType, prompt) {
  const fmt = mediaType.replace("image/", ""); // jpeg | png | gif | webp
  const input = {
    modelId: "amazon.nova-pro-v1:0",
    messages: [{
      role: "user",
      content: [
        { image: { format: fmt, source: { bytes: Buffer.from(imageBase64, "base64") } } },
        { text: prompt },
      ],
    }],
    inferenceConfig: { maxTokens: 800, temperature: 0.5 },
  };
  const response = await client.send(new ConverseCommand(input));
  return response.output?.message?.content?.[0]?.text || "";
}