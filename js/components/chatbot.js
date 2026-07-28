// js/components/chatbot.js — Groq AI Customer Assistant Widget

import { state } from '../state.js';
import { chatWithAI } from '../api.js';

let chatHistory = [];

export function renderChatbot() {
  const container = document.getElementById('chatbot-container');
  if (!container) return;

  container.innerHTML = `
    <button class="chat-bubble" id="chat-toggle-btn" title="Ask AI Mandir Assistant">🤖</button>

    <div class="chat-panel" id="chat-panel">
      <div class="chat-head">
        <div>
          <strong>Jainson AI Assistant</strong><br>
          <span>Ask pricing, dimensions & custom mandirs</span>
        </div>
        <button class="btn small danger" id="chat-close-btn">✕</button>
      </div>
      <div class="chat-messages" id="chat-messages">
        <div class="chat-msg bot">
          Namaste! 🙏 I am your Jainson Marble assistant. Ask me anything about our handcrafted marble temples, murtis, pricing, or custom designs!
        </div>
      </div>
      <div class="chat-foot">
        <input type="text" id="chat-input" placeholder="Ask e.g. What is Makrana marble price?">
        <button class="btn primary small" id="chat-send-btn">Send</button>
      </div>
    </div>
  `;

  const toggleBtn = document.getElementById('chat-toggle-btn');
  const closeBtn = document.getElementById('chat-close-btn');
  const panel = document.getElementById('chat-panel');
  const sendBtn = document.getElementById('chat-send-btn');
  const inputEl = document.getElementById('chat-input');

  if (toggleBtn && panel) {
    toggleBtn.addEventListener('click', () => {
      panel.classList.toggle('open');
    });
  }

  if (closeBtn && panel) {
    closeBtn.addEventListener('click', () => {
      panel.classList.remove('open');
    });
  }

  if (sendBtn && inputEl) {
    sendBtn.addEventListener('click', handleSend);
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSend();
    });
  }
}

async function handleSend() {
  const inputEl = document.getElementById('chat-input');
  const msgContainer = document.getElementById('chat-messages');
  if (!inputEl || !msgContainer) return;

  const text = inputEl.value.trim();
  if (!text) return;

  inputEl.value = '';

  // Append user message
  const userDiv = document.createElement('div');
  userDiv.className = 'chat-msg user';
  userDiv.textContent = text;
  msgContainer.appendChild(userDiv);

  // Typing indicator
  const typingDiv = document.createElement('div');
  typingDiv.className = 'chat-msg bot typing';
  typingDiv.textContent = 'Typing response...';
  msgContainer.appendChild(typingDiv);
  msgContainer.scrollTop = msgContainer.scrollHeight;

  // Build catalogue summary string for AI context
  const catalogueStr = state.products.map(p => `${p.name} | ${p.category} | ${p.material} | ${p.size} | ₹${p.price}`).join('\n');

  try {
    const res = await chatWithAI(text, chatHistory, catalogueStr);
    if (typingDiv.parentNode) msgContainer.removeChild(typingDiv);

    const botDiv = document.createElement('div');
    botDiv.className = 'chat-msg bot';
    botDiv.textContent = res.text || 'Namaste! Please connect with us on WhatsApp for details.';
    msgContainer.appendChild(botDiv);

    chatHistory.push({ role: 'user', content: text });
    chatHistory.push({ role: 'assistant', content: res.text });
  } catch (e) {
    if (typingDiv.parentNode) msgContainer.removeChild(typingDiv);
    const errDiv = document.createElement('div');
    errDiv.className = 'chat-msg bot';
    errDiv.textContent = 'Unable to connect to AI server right now. Please message us directly on WhatsApp!';
    msgContainer.appendChild(errDiv);
  }

  msgContainer.scrollTop = msgContainer.scrollHeight;
}
