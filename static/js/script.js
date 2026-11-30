/* =========================================================
   Frontend logic: navigation, scroll effects, AI chatbot.
   The Gemini API key NEVER lives here — we only call our own
   Flask endpoint (/api/chat), which talks to Gemini server-side.
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("year").textContent = new Date().getFullYear();
  initNavigation();
  initRevealAnimations();
  initChatbot();
});

/* ---------- Navigation ---------- */
function initNavigation() {
  const navbar = document.getElementById("navbar");
  const toggle = document.getElementById("navToggle");
  const links = document.getElementById("navLinks");
  const navAnchors = links.querySelectorAll("a");

  toggle.addEventListener("click", () => {
    const isOpen = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", isOpen);
    toggle.innerHTML = isOpen ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
  });

  // Close the mobile menu after choosing a link
  navAnchors.forEach((a) =>
    a.addEventListener("click", () => {
      links.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
    })
  );

  // Navbar background after scrolling
  const onScroll = () => navbar.classList.toggle("scrolled", window.scrollY > 20);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Highlight the nav link of the section currently in view
  const sections = document.querySelectorAll("main section[id]");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navAnchors.forEach((a) =>
          a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`)
        );
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => observer.observe(s));
}

/* ---------- Fade-in on scroll ---------- */
function initRevealAnimations() {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  items.forEach((el) => observer.observe(el));
}

/* ---------- AI Chatbot ---------- */
function initChatbot() {
  const toggleBtn = document.getElementById("chatToggle");
  const closeBtn = document.getElementById("chatClose");
  const chatWindow = document.getElementById("chatWindow");
  const messagesEl = document.getElementById("chatMessages");
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const sendBtn = document.getElementById("chatSend");
  const suggestions = document.getElementById("chatSuggestions");

  const WELCOME =
    "Hi! I'm Umut's AI assistant. Feel free to ask me about his education, skills, projects, and professional interests.";
  const MAX_LENGTH = 500;
  const history = []; // [{role: "user"|"model", text}]
  let isWaiting = false;
  let welcomed = false;

  function openChat() {
    chatWindow.hidden = false;
    toggleBtn.classList.add("open");
    toggleBtn.setAttribute("aria-expanded", "true");
    if (!welcomed) {
      addMessage(WELCOME, "bot");
      welcomed = true;
    }
    setTimeout(() => input.focus(), 50);
  }

  function closeChat() {
    chatWindow.hidden = true;
    toggleBtn.classList.remove("open");
    toggleBtn.setAttribute("aria-expanded", "false");
  }

  toggleBtn.addEventListener("click", () => (chatWindow.hidden ? openChat() : closeChat()));
  closeBtn.addEventListener("click", closeChat);
  document.querySelectorAll("[data-open-chat]").forEach((b) => b.addEventListener("click", openChat));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !chatWindow.hidden) closeChat();
  });

  suggestions.querySelectorAll("button").forEach((btn) =>
    btn.addEventListener("click", () => sendMessage(btn.textContent))
  );

  // Enter submits the form natively; we intercept to send via fetch
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage(input.value);
  });

  async function sendMessage(rawText) {
    const text = rawText.trim();
    if (!text || isWaiting) return;
    if (text.length > MAX_LENGTH) {
      addMessage(`Please keep your message under ${MAX_LENGTH} characters.`, "error");
      return;
    }

    suggestions.style.display = "none";
    addMessage(text, "user");
    input.value = "";
    setWaiting(true);
    const typingEl = showTyping();

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: history.slice(-10) }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status}).`);
      }
      addMessage(data.reply, "bot");
      history.push({ role: "user", text }, { role: "model", text: data.reply });
    } catch (err) {
      const msg =
        err instanceof TypeError
          ? "Network error — please check your connection and try again."
          : err.message;
      addMessage(msg, "error");
    } finally {
      typingEl.remove();
      setWaiting(false);
      input.focus();
    }
  }

  function setWaiting(state) {
    isWaiting = state;
    sendBtn.disabled = state;
    input.disabled = state;
  }

  function addMessage(text, type) {
    const el = document.createElement("div");
    el.className = `message ${type}`;
    if (type === "bot") el.innerHTML = renderMarkdown(text);
    else el.textContent = text; // user/error text is never parsed as HTML
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function showTyping() {
    const el = document.createElement("div");
    el.className = "message bot typing";
    el.setAttribute("aria-label", "Assistant is typing");
    el.innerHTML = "<span></span><span></span><span></span>";
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return el;
  }
}

/* Minimal, safe Markdown → HTML (escapes first, then **bold**, *italic*, lists). */
function renderMarkdown(text) {
  const escaped = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const inline = (s) =>
    s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

  const blocks = [];
  let list = null;
  escaped.split("\n").forEach((line) => {
    const item = line.match(/^\s*[-*•]\s+(.*)$/);
    if (item) {
      if (!list) { list = []; blocks.push(list); }
      list.push(`<li>${inline(item[1])}</li>`);
    } else {
      list = null;
      if (line.trim()) blocks.push(`<p>${inline(line)}</p>`);
    }
  });
  return blocks.map((b) => (Array.isArray(b) ? `<ul>${b.join("")}</ul>` : b)).join("");
}
