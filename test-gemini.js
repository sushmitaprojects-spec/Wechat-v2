import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = "gen-lang-client-0230511343";
// This is not a valid API key, it looks like a project ID. Let's see what the API returns.

async function test() {
    try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const result = await model.generateContent("hello");
        const response = await result.response;
        console.log("Success:", response.text());
    } catch (e) {
        console.error("Error:", e.message);
    }
}

test();
