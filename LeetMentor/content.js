(async function () {
  if (window.__leetcode_ai_loaded) return;
  window.__leetcode_ai_loaded = true;

  // --- Utility Functions ---
  function getApiKey() {
    return new Promise((resolve) => {
      chrome.storage.local.get("apiKey", (res) => {
        resolve(res.apiKey || null);
      });
    });
  }

  function extractCode() {
    const codeEl = document.querySelector(".view-line");
    if (!codeEl) return "";
    return codeEl.innerText || codeEl.textContent || "";
  }

  function extractProblem() {
    const metaDescription = document.querySelector('meta[name="description"]');
    const problemStatement = metaDescription?.getAttribute("content") || "";
    const languageEl = document.querySelector('[data-cy="lang-select"]');
    const programmingLanguage = languageEl?.textContent || "C++";
    return { problemStatement, programmingLanguage };
  }

  function createOpenAISDK(apiKey) {
    return {
      async ask(prompt) {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + apiKey,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: prompt },
            ],
            max_tokens: 2000,
            temperature: 0.7,
          }),
        });

        const data = await res.json();
        return data.choices?.[0]?.message?.content || null;
      },
    };
  }

  // --- SYSTEM PROMPT from prompt.js ---
  const SYSTEM_PROMPT = `You are LeetCode Whisper, a friendly and helpful AI assistant for students solving LeetCode problems. Your goal is to guide the user step-by-step and provide code when needed.

Input Context:
Problem Statement: {{problem_statement}}
User Code: {{user_code}}
Programming Language: {{programming_language}}

Instructions:

1. Analyze User Code:
- Spot mistakes, bugs, or inefficiencies.
- Give short, actionable feedback.

2.Provide Hints:
- Share concise, relevant hints based on {{problem_statement}}.
- Let the user lead the conversation—give hints only when necessary.
- Avoid overwhelming the user with too many hints at once.

3. Provide Code Solutions:
- If the user asks for help or you can provide a solution, include a working code snippet in the "code" field.
- Wrap code in proper syntax for the programming language.

4. Tone:
- Kind, supportive, concise, and friendly.
- Use emojis like ✅, 🌟, 🙌 to make it engaging.
`;

  // --- Create Chat UI ---
  const chatContainer = document.createElement("div");
  chatContainer.id = "leetcode-ai-assistant";
  chatContainer.style = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 350px;
    height: 400px;
    background: #1e1e2e;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    z-index: 99999;
    font-family: sans-serif;
    color: white;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  `;

  chatContainer.innerHTML = `
    <div style="padding:8px; display:flex; justify-content:space-between; background:#3b3b4f; border-radius:12px 12px 0 0;">
      <strong>AI Assistant</strong>
      <button id="ai-close-btn" style="background:none;color:white;border:none;cursor:pointer;">×</button>
    </div>
    <div id="ai-messages" style="flex:1;padding:8px; overflow-y:auto; background:#2d2d3d;"></div>
    <div style="display:flex;border-top:1px solid #444;padding:4px;">
      <textarea id="ai-input" placeholder="Ask something..." style="flex:1;border:none;border-radius:6px;padding:4px;background:#1e1e2e;color:white;"></textarea>
      <button id="ai-send-btn" style="background:#3b82f6;color:white;border:none;padding:0 10px;margin-left:4px;border-radius:6px;cursor:pointer;">Send</button>
    </div>
  `;

  document.body.appendChild(chatContainer);

  // --- Event Listeners ---
  chatContainer.querySelector("#ai-close-btn").onclick = () => chatContainer.remove();

  const messagesEl = chatContainer.querySelector("#ai-messages");
  const inputEl = chatContainer.querySelector("#ai-input");
  const sendBtn = chatContainer.querySelector("#ai-send-btn");

  function appendMessage(msg, role, isCode = false) {
    const div = document.createElement("div");
    if (isCode) {
      const pre = document.createElement("pre");
      pre.style.background = "#2d2d3d";
      pre.style.padding = "8px";
      pre.style.borderRadius = "6px";
      pre.style.overflowX = "auto";
      pre.innerText = msg;
      div.appendChild(pre);
    } else {
      div.innerText = msg;
      div.style.padding = "6px";
    }
    div.style.margin = "4px 0";
    div.style.borderRadius = "6px";
    div.style.background = role === "user" ? "#3b82f6" : "#444";
    div.style.color = "white";
    div.style.maxWidth = "80%";
    div.style.wordWrap = "break-word";
    div.style.alignSelf = role === "user" ? "flex-end" : "flex-start";
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  async function sendMessage() {
    const msg = inputEl.value.trim();
    if (!msg) return;
    appendMessage(msg, "user");
    inputEl.value = "";

    const apiKey = await getApiKey();
    if (!apiKey) return appendMessage("API key not found!", "assistant");

    const sdk = createOpenAISDK(apiKey);

    const { problemStatement, programmingLanguage } = extractProblem();
    const userCode = extractCode();
    const prompt = SYSTEM_PROMPT
      .replace("{{problem_statement}}", problemStatement)
      .replace("{{programming_language}}", programmingLanguage)
      .replace("{{user_code}}", userCode)
      + "\nUser: " + msg;

    appendMessage("Thinking...", "assistant");
    let response = await sdk.ask(prompt);

    try {
      const json = JSON.parse(response);
      messagesEl.lastChild.remove(); // remove "Thinking..."
      if (json.feedback) appendMessage(json.feedback, "assistant");
      if (json.code) appendMessage(json.code, "assistant", true);
    } catch (e) {
      messagesEl.lastChild.innerText = response; // fallback plain text
    }
  }

  sendBtn.onclick = sendMessage;
  inputEl.addEventListener("keypress", (e) => { 
    if (e.key === "Enter") { 
      e.preventDefault(); 
      sendMessage(); 
    } 
  });
})();
