/* Sjøbua-kortet — påmelding, poengvisning og wallet-lenker */
(() => {
  "use strict";

  const form = document.getElementById("wallet-form");
  if (!form) return;

  const panel = document.querySelector(".wallet-panel");
  const result = document.getElementById("wallet-result");
  const resultTitle = document.getElementById("wallet-result-title");
  const resultPoints = document.getElementById("wallet-result-points");
  const resultMeta = document.getElementById("wallet-result-meta");
  const buttons = document.getElementById("wallet-buttons");
  const memberLink = document.getElementById("wallet-member-link");
  const resetButton = document.getElementById("wallet-reset");
  const deleteButton = document.getElementById("wallet-delete");
  const note = document.getElementById("wallet-note");
  const statusEl = document.getElementById("wallet-status");
  const resultStatus = document.getElementById("wallet-result-status");
  const submit = document.getElementById("wallet-submit");

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let current = null;

  function setStatus(message, tone = "info") {
    statusEl.textContent = message;
    statusEl.dataset.tone = tone;
  }

  function setBusy(busy) {
    submit.disabled = busy;
    submit.textContent = busy ? "Lager kortet …" : "Lag kortet mitt";
  }

  async function request(path, options = {}) {
    const response = await fetch(path, {
      headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}) },
      ...options,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      /* tomt svar */
    }

    if (!response.ok) {
      const error = new Error(
        (data && data.error) || "Noe gikk galt. Prøv igjen om litt."
      );
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function walletButton(href, label, className) {
    const link = document.createElement("a");
    link.className = `btn ${className}`;
    link.href = href;
    link.textContent = label;
    return link;
  }

  function showResult(data, fresh) {
    if (!data || !data.member) return;
    current = data;

    const { member, wallet } = data;
    form.hidden = true;
    result.hidden = false;
    note.hidden = true;
    panel.classList.add("is-member");
    resultStatus.textContent = "";

    resultTitle.textContent = fresh
      ? `Velkommen, ${member.firstName}!`
      : `Hei, ${member.firstName}.`;
    resultPoints.textContent = String(member.points);

    const reward = member.nextReward || { points: 0, valueNok: 0 };
    const available = Number(member.rewardsEarned) || 0;
    const nextText =
      available > 0
        ? `${available * reward.valueNok} kr er klart til bruk`
        : `${reward.points} poeng til ${reward.valueNok} kr`;
    resultMeta.textContent = `${member.tier.label} · ${nextText} · Medlemsnr. ${member.id}`;

    buttons.replaceChildren();
    if (wallet && wallet.apple) {
      buttons.append(walletButton(wallet.apple, "Legg i Apple Wallet", "btn-wallet"));
    }
    if (wallet && wallet.google) {
      buttons.append(walletButton(wallet.google, "Legg i Google Wallet", "btn-google btn-wallet"));
    }
    if (!buttons.children.length) {
      note.hidden = false;
    }

    memberLink.href = member.memberUrl;
    deleteButton.hidden = false;

    resultTitle.tabIndex = -1;
    resultTitle.focus({ preventScroll: true });
  }

  function showForm() {
    current = null;
    result.hidden = true;
    form.hidden = false;
    panel.classList.remove("is-member");
    deleteButton.hidden = true;
    form.reset();
    setStatus("");
  }

  function readForm() {
    const firstName = form.elements.namedItem("firstName").value.trim();
    const lastName = form.elements.namedItem("lastName").value.trim();
    const email = form.elements.namedItem("email").value.trim();
    const consent = form.elements.namedItem("consent").checked;
    return { firstName, lastName, email, consent };
  }

  function validate(values) {
    if (!values.firstName || !values.lastName) {
      setStatus("Fyll inn både fornavn og etternavn.");
      (values.firstName ? form.elements.namedItem("lastName") : form.elements.namedItem("firstName")).focus();
      return false;
    }
    if (!emailPattern.test(values.email)) {
      setStatus("Fyll inn en gyldig e-postadresse.");
      form.elements.namedItem("email").focus();
      return false;
    }
    if (!values.consent) {
      setStatus("Du må godta personvernerklæringen for å lage kortet.");
      form.elements.namedItem("consent").focus();
      return false;
    }
    return true;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = readForm();
    if (!validate(values)) return;

    setBusy(true);
    setStatus("Lager kortet ditt …");
    try {
      const data = await request("/api/wallet/enroll", {
        method: "POST",
        body: JSON.stringify(values),
      });

      if (data.member && data.member.memberUrl) {
        try {
          const url = new URL(data.member.memberUrl);
          const token = url.searchParams.get("medlem");
          if (token) {
            const here = new URL(window.location.href);
            here.searchParams.set("medlem", token);
            here.hash = "kort";
            window.history.replaceState(null, "", here);
          }
        } catch {
          /* URL-en er bare en bekvemmelighet */
        }
      }

      showResult(data, true);
    } catch (error) {
      setStatus(error.message, "error");
      if (error.status === 409) {
        form.elements.namedItem("email").focus();
      }
    } finally {
      setBusy(false);
    }
  });

  resetButton.addEventListener("click", () => {
    const here = new URL(window.location.href);
    here.searchParams.delete("medlem");
    here.hash = "kort";
    window.history.replaceState(null, "", here);
    showForm();
    form.elements.namedItem("firstName").focus();
  });

  deleteButton.addEventListener("click", async () => {
    if (!current) return;
    const confirmed = window.confirm(
      "Slette kortet og alle opplysningene vi har lagret om deg? Dette kan ikke angres."
    );
    if (!confirmed) return;

    deleteButton.disabled = true;
    resultStatus.textContent = "Sletter …";
    try {
      const token = new URL(current.member.memberUrl).searchParams.get("medlem");
      await request(`/api/wallet/member?token=${encodeURIComponent(token)}`, {
        method: "DELETE",
      });
      const here = new URL(window.location.href);
      here.searchParams.delete("medlem");
      here.hash = "kort";
      window.history.replaceState(null, "", here);
      showForm();
      setStatus("Kortet er slettet. Velkommen tilbake når du vil.");
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      resultStatus.textContent = error.message;
    } finally {
      deleteButton.disabled = false;
    }
  });

  async function loadMember(token) {
    setStatus("Henter kortet ditt …");
    try {
      const data = await request(`/api/wallet/member?token=${encodeURIComponent(token)}`);
      setStatus("");
      showResult(data, false);
    } catch (error) {
      setStatus(error.message, "error");
    }
  }

  async function init() {
    const token = new URLSearchParams(window.location.search).get("medlem");

    try {
      const response = await fetch("/api/wallet/status", {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("ikke aktivert");
      const status = await response.json();
      if (!status.enabled) {
        throw new Error("ikke aktivert");
      }
    } catch {
      submit.disabled = true;
      setStatus(
        "Kortet er ikke åpnet for påmelding ennå. Ring oss på 405 65 550, så ordner vi det."
      );
      return;
    }

    if (token) {
      loadMember(token);
    }
  }

  init();
})();
