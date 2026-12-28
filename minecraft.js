const SERVER_ADDRESS = "";
const BEDROCK_PORT = "19132";
const DISCORD_URL = "";

const serverAddress = document.getElementById("serverAddress");
const copyButton = document.getElementById("copyButton");
const copyLabel = document.getElementById("copyLabel");
const status = document.getElementById("serverStatus");
const statusText = document.getElementById("statusText");
const onlineCount = document.getElementById("onlineCount");
const connectionNote = document.getElementById("connectionNote");
const discordLink = document.getElementById("discordLink");
const toast = document.getElementById("toast");
const menuButton = document.getElementById("menuButton");
const navLinks = document.querySelector(".nav-links");

serverAddress.textContent = SERVER_ADDRESS || "IP ще не налаштовано";
copyButton.disabled = !SERVER_ADDRESS;
copyButton.style.opacity = SERVER_ADDRESS ? "1" : ".72";
copyLabel.textContent = SERVER_ADDRESS ? "Скопіювати" : "Очікується";
if (SERVER_ADDRESS) {
  connectionNote.innerHTML = `Java: ${SERVER_ADDRESS} <span>•</span> Bedrock: ${SERVER_ADDRESS}:${BEDROCK_PORT}`;
}

if (!DISCORD_URL) {
  discordLink.setAttribute("href", "#join");
  discordLink.addEventListener("click", event => {
    event.preventDefault();
    showToast("Посилання Discord ще не налаштовано");
  });
}

async function copyServerAddress() {
  if (!SERVER_ADDRESS) {
    showToast("Спочатку налаштуйте IP сервера");
    return;
  }

  try {
    await navigator.clipboard.writeText(SERVER_ADDRESS);
  } catch {
    const input = document.createElement("textarea");
    input.value = SERVER_ADDRESS;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }

  copyLabel.textContent = "Скопійовано";
  showToast("IP скопійовано");
  setTimeout(() => { copyLabel.textContent = "Скопіювати"; }, 1800);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1800);
}

copyButton.addEventListener("click", copyServerAddress);

menuButton.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
});

navLinks.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  });
});
