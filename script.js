const menuButton = document.querySelector(".menu-button");
const navigation = document.querySelector(".main-nav");

if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    navigation.classList.toggle("open", !isOpen);
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      navigation.classList.remove("open");
    });
  });
}

const hostSections = [...document.querySelectorAll("[data-host-section]")];
if (hostSections.length) {
  const hostname = window.location.hostname.toLowerCase();
  const useGitHubText =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".github.io");
  hostSections.forEach((section) => {
    section.hidden =
      section.dataset.hostSection === "github" ? !useGitHubText : useGitHubText;
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

const sections = [...document.querySelectorAll("main section[id]")];
const navLinks = [...document.querySelectorAll(".main-nav a[href^='#']")];
if ("IntersectionObserver" in window && sections.length && navLinks.length) {
  const observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    navLinks.forEach((link) => {
      link.classList.toggle("active", link.hash === `#${visible.target.id}`);
    });
  }, { rootMargin: "-20% 0px -65%", threshold: [0.1, 0.25, 0.5] });
  sections.forEach((section) => observer.observe(section));
}

document.querySelectorAll("[data-lang-switch]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (!window.location.hash) return;
    event.preventDefault();
    window.location.assign(link.href + window.location.hash);
  });
});

const form = document.querySelector("#contact-form");
if (form) {
  const status = form.querySelector(".form-status");
  const isTurkish = document.documentElement.lang === "tr";
  const messages = isTurkish
    ? {
        required: "Lütfen tüm zorunlu alanları doldurun.",
        success: "Talebiniz başarıyla gönderildi.",
        test: "Bu test sürümünde e-posta gönderimi aktif değildir. Lütfen info@mersoftware.com.tr adresine e-posta gönderin.",
        error: "Talebiniz gönderilemedi. Lütfen tekrar deneyin veya info@mersoftware.com.tr adresine e-posta gönderin.",
        retry: "Gönderim alınamadı. Lütfen tekrar deneyin."
      }
    : {
        required: "Please complete all required fields.",
        success: "Your inquiry was submitted successfully.",
        test: "Email delivery is not active in this test deployment. Please email info@mersoftware.com.tr instead.",
        error: "Your inquiry could not be submitted. Please retry or email info@mersoftware.com.tr instead.",
        retry: "Submission could not be completed. Please retry."
      };

  form.querySelectorAll("input, textarea").forEach((field) => {
    field.addEventListener("input", () => field.removeAttribute("aria-invalid"));
    field.addEventListener("change", () => field.removeAttribute("aria-invalid"));
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.className = "form-status";
    form.querySelectorAll("[aria-invalid]").forEach((field) => field.removeAttribute("aria-invalid"));
    if (!form.checkValidity()) {
      status.className = "form-status form-status-error";
      status.textContent = messages.required;
      form.querySelectorAll(":invalid").forEach((field) => {
        if (field !== form.elements.companyWebsite) field.setAttribute("aria-invalid", "true");
      });
      form.reportValidity();
      return;
    }
    if (form.elements.companyWebsite && form.elements.companyWebsite.value) return;

    const endpoint = form.dataset.formEndpoint;
    if (!endpoint || endpoint.startsWith("TODO(owner)")) {
      status.className = "form-status form-status-error";
      status.textContent = messages.error;
      return;
    }

    const hostname = window.location.hostname.toLowerCase();
    const isTestDeployment =
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname.endsWith(".github.io");
    if (isTestDeployment) {
      status.className = "form-status form-status-test";
      status.textContent = messages.test;
      submitButton.disabled = false;
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    const data = Object.fromEntries(new FormData(form).entries());
    data.lang = isTurkish ? "tr" : "en";
    try {
      const csrfResponse = await fetch(endpoint + "?action=csrf", {
        method: "GET",
        credentials: "same-origin",
        headers: { "Accept": "application/json" }
      });
      if (!csrfResponse.ok) throw new Error("CSRF request failed");
      const csrfData = await csrfResponse.json();
      if (!csrfData.csrfToken) throw new Error("CSRF token missing");
      data.csrfToken = csrfData.csrfToken;

      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error("Form submission failed");
      status.className = "form-status form-status-success";
      status.textContent = messages.success;
      form.reset();
    } catch (_error) {
      status.className = "form-status form-status-error";
      status.textContent = messages.error;
    } finally {
      submitButton.disabled = false;
    }
  });
}
