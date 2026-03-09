const apiKey = "GlVGYHqc3SyCEGqmeHg5O71YV6mN8tLp";
const endpoint = `https://api.giphy.com/v1/gifs/trending?api_key=${apiKey}&limit=2`;

async function test() {
    try {
        const response = await fetch(endpoint);
        const data = await response.json();
        console.log("Success:", data.meta);
    } catch (e) {
        console.error("Error:", e.message);
    }
}

test();
