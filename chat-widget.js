// ── AI Chat Widget ─────────────────────────────────────────────────────────────
// Connects your portfolio to the FastAPI backend on Render.
// Drop this file + chat-widget.css into your Portfolio folder,
// then add two lines to index.html (see bottom of this file).

(function () {

  // ── CONFIG — update this if your Render URL changes ──────────────────────────
  const BACKEND_URL = "https://portfolio-yijp.onrender.com";

  // ── Conversation memory — keeps track of the full chat so the AI remembers ───
  // This is the "history" array we send to /chat with every message.
  // Think of it like giving the AI a transcript of the whole conversation so far.
  let conversationHistory = [];

  // ── Build the HTML for the widget ────────────────────────────────────────────
  // We inject it into the page dynamically so you don't have to touch index.html much.
  document.body.insertAdjacentHTML("beforeend", `
    <!-- Floating chat button -->
    <button id="ai-chat-toggle" aria-label="Chat with my AI">🤖</button>

    <!-- Chat window (hidden by default) -->
    <div id="ai-chat-window" role="dialog" aria-label="AI Portfolio Chat">

      <!-- Header -->
      <div id="ai-chat-header">
        <div>
          <h3>Chat with Abhinav's AI</h3>
          <span>Ask me anything about his experience & projects</span>
        </div>
        <button id="ai-chat-close" aria-label="Close chat">✕</button>
      </div>

      <!-- Messages area -->
      <div id="ai-chat-messages">
        <!-- Welcome message -->
        <div class="ai-msg bot">
          👋 Hi! I'm Abhinav's AI assistant. Ask me about his projects,
          skills, experience, or paste a job description to check fit!
        </div>
      </div>

      <!-- Input row -->
      <div id="ai-chat-input-row">
        <textarea
          id="ai-chat-input"
          placeholder="Ask something..."
          rows="1"
          aria-label="Your message"
        ></textarea>
        <button id="ai-chat-send" aria-label="Send">➤</button>
      </div>
    </div>
  `);

  // ── Get references to DOM elements ───────────────────────────────────────────
  const toggle   = document.getElementById("ai-chat-toggle");
  const window_  = document.getElementById("ai-chat-window");
  const closeBtn = document.getElementById("ai-chat-close");
  const messages = document.getElementById("ai-chat-messages");
  const input    = document.getElementById("ai-chat-input");
  const sendBtn  = document.getElementById("ai-chat-send");

  // ── Open / Close the chat window ─────────────────────────────────────────────
  toggle.addEventListener("click", () => {
    window_.classList.toggle("open");
    if (window_.classList.contains("open")) input.focus();
  });

  closeBtn.addEventListener("click", () => {
    window_.classList.remove("open");
  });

  // ── Hero CTA button — "Chat with my AI" in the hero section ──────────────────
  function bindHeroChatButton() {
    const heroChatBtn = document.getElementById("hero-chat-btn");
    if (heroChatBtn) {
      heroChatBtn.addEventListener("click", () => {
        window_.classList.add("open");
        input.focus();
        // Smooth scroll so the chat window is visible on mobile
        window_.scrollIntoView({ behavior: "smooth", block: "end" });
      });
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindHeroChatButton);
  } else {
    bindHeroChatButton();
  }

  // ── Send message when user presses Enter (Shift+Enter = new line) ─────────────
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  sendBtn.addEventListener("click", sendMessage);

  // ── Auto-resize the textarea as the user types ───────────────────────────────
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  });

  // ── Helper: add a message bubble to the chat window ──────────────────────────
  // role = "user" | "bot" | "typing"
  function addMessage(role, text) {
    const div = document.createElement("div");
    div.classList.add("ai-msg", role === "user" ? "user" : "bot");

    if (role === "typing") {
      // Show animated dots while waiting for the API response
      div.classList.add("typing");
      div.innerHTML = "<span></span><span></span><span></span>";
    } else {
      // Convert **bold** markdown to <strong> tags for nicer output
      div.innerHTML = text
        .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
        .replace(/\n/g, "<br>");
    }

    messages.appendChild(div);
    // Auto-scroll to the latest message
    messages.scrollTop = messages.scrollHeight;
    return div;
  }

  // ── Main function: send a message to the backend ─────────────────────────────
  async function sendMessage() {
    const userText = input.value.trim();
    if (!userText) return;

    // 1. Show the user's message in the chat
    addMessage("user", userText);

    // 2. Clear the input box and disable the send button
    input.value = "";
    input.style.height = "auto";
    sendBtn.disabled = true;

    // 3. Show typing animation while we wait for the backend
    const typingBubble = addMessage("typing");

    try {
      // 4. Call the backend /chat endpoint
      // We send:
      //   - message: the current question
      //   - history: the full conversation so far (this is the MEMORY feature!)
      const response = await fetch(`${BACKEND_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          history: conversationHistory,   // <── this gives the AI memory
        }),
      });

      const data = await response.json();
      const answer = data.answer || "Sorry, I couldn't get a response.";

      // 5. Remove typing dots and show the real answer
      typingBubble.remove();
      addMessage("bot", answer);

      // 6. Update conversation history so the AI remembers this exchange
      // next time the user asks something
      conversationHistory.push({ role: "user",      content: userText });
      conversationHistory.push({ role: "assistant", content: answer  });

    } catch (err) {
      // Handle network errors (e.g. Render cold start timeout)
      typingBubble.remove();
      addMessage("bot",
        "⏳ The server is waking up (cold start). Please wait 20 seconds and try again."
      );
      console.error("Chat error:", err);
    }

    // 7. Re-enable send button
    sendBtn.disabled = false;
    input.focus();
  }

})(); // End of IIFE — everything is self-contained, no global variables leaked

// ── HOW TO ADD THIS TO YOUR PORTFOLIO ────────────────────────────────────────
// Add these 2 lines just before </body> in index.html:
//
//   <link rel="stylesheet" href="chat-widget.css">
//   <script src="chat-widget.js" defer></script>
//
// That's it. The widget will appear on every page automatically.
