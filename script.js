const menuButton = document.querySelector(".menu-button");
const navigation = document.querySelector(".main-nav");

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

const sections = [...document.querySelectorAll("main section[id]")];
const navLinks = [...navigation.querySelectorAll("a[href^='#']")];

const updateActiveLink = () => {
  const pageName = window.location.pathname.split("/").pop().toLowerCase();
  if (pageName === "products.html" || pageName === "services.html") {
    navLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === pageName);
    });
    return;
  }

  const current = sections
    .filter((section) => section.getBoundingClientRect().top <= 160)
    .at(-1);

  navLinks.forEach((link) => {
    link.classList.toggle("active", Boolean(current && link.hash === `#${current.id}`));
  });
};

window.addEventListener("scroll", updateActiveLink, { passive: true });
updateActiveLink();

document.querySelector("#year").textContent = new Date().getFullYear();
