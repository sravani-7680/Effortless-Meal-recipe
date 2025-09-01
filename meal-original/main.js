const SEARCH_API_URL = "https://www.themealdb.com/api/json/v1/1/search.php?s=";
const RANDOM_API_URL = "https://www.themealdb.com/api/json/v1/1/random.php";
const LOOKUP_API_URL = "https://www.themealdb.com/api/json/v1/1/lookup.php?i=";

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const resultsGrid = document.getElementById("results-grid");
const messageArea = document.getElementById("message-area");
const randomButton = document.getElementById("random-button");
const modal = document.getElementById("recipe-modal");
const modalContent = document.getElementById("recipe-details-content");
const modalCloseBtn = document.getElementById("modal-close-btn");

// --- Speech helpers ---
function speakText(text, opts = {}) {
  if (!("speechSynthesis" in window)) {
    alert("Sorry, your browser does not support speech synthesis.");
    return;
  }
  window.speechSynthesis.cancel(); // avoid overlaps
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = opts.lang || "en-US";
  utterance.rate = opts.rate || 1;
  utterance.pitch = opts.pitch || 1;
  window.speechSynthesis.speak(utterance);
}
function stopSpeech() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

// --- UI helpers ---
function showMessage(message, isError = false, isLoading = false) {
  messageArea.textContent = message;
  messageArea.className = "message";
  if (isError) messageArea.classList.add("error");
  if (isLoading) messageArea.classList.add("loading");
}
function clearMessage() {
  messageArea.textContent = "";
  messageArea.className = "message";
}
function showModal() {
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}
function closeModal() {
  stopSpeech(); // stop reading when closing
  modal.classList.add("hidden");
  document.body.style.overflow = "";
}

// --- Search flow ---
searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const searchTerm = searchInput.value.trim();
  if (searchTerm) {
    searchRecipes(searchTerm);
  } else {
    showMessage("Please enter a search term", true);
  }
});

async function searchRecipes(query) {
  showMessage(`Searching for "${query}"...`, false, true);
  resultsGrid.innerHTML = "";
  try {
    const response = await fetch(`${SEARCH_API_URL}${encodeURIComponent(query)}`);
    if (!response.ok) throw new Error("Network error");
    const data = await response.json();
    clearMessage();
    if (data.meals) {
      displayRecipes(data.meals);
    } else {
      showMessage(`No recipes found for "${query}"`);
    }
  } catch (err) {
    showMessage("Something went wrong. Please try again.", true);
  }
}

function displayRecipes(recipes) {
  if (!recipes || recipes.length === 0) {
    showMessage("No recipes to display");
    return;
  }
  resultsGrid.innerHTML = ""; // reset
  recipes.forEach((recipe) => {
    const recipeDiv = document.createElement("div");
    recipeDiv.classList.add("recipe-item");
    recipeDiv.dataset.id = recipe.idMeal;
    recipeDiv.innerHTML = `
      <img src="${recipe.strMealThumb}" alt="${recipe.strMeal}" loading="lazy">
      <h3>${recipe.strMeal}</h3>
    `;
    resultsGrid.appendChild(recipeDiv);
  });
}

// --- Random recipe ---



randomButton.addEventListener("click", getRandomRecipes);

async function getRandomRecipes() {
  showMessage("Fetching random recipes...", false, true);
  resultsGrid.innerHTML = "";

  try {
    const numberOfRecipes = 5;
    const requests = Array.from({ length: numberOfRecipes }, () =>
      fetch(RANDOM_API_URL).then(res => res.json())
    );

    const responses = await Promise.all(requests);
    const recipes = responses
      .map(r => r.meals && r.meals[0])
      .filter(Boolean);

    clearMessage();
    if (recipes.length > 0) {
      displayRecipes(recipes);
    } else {
      showMessage("Could not fetch random recipes.", true);
    }

  } catch (err) {
    showMessage("Failed to fetch random recipes. Please try again.", true);
  }
}


// --- Click a card -> details ---
resultsGrid.addEventListener("click", (e) => {
  const card = e.target.closest(".recipe-item");
  if (card) {
    const recipeId = card.dataset.id;
    getRecipeDetails(recipeId);
  }
});

async function getRecipeDetails(id) {
  modalContent.innerHTML = '<p class="message loading">Loading details...</p>';
  showModal();
  try {
    const response = await fetch(`${LOOKUP_API_URL}${id}`);
    if (!response.ok) throw new Error("Failed to fetch recipe details.");
    const data = await response.json();
    if (data.meals && data.meals.length > 0) {
      displayRecipeDetails(data.meals[0]);
    } else {
      modalContent.innerHTML = '<p class="message error">Could not load recipe details.</p>';
    }
  } catch (err) {
    modalContent.innerHTML = '<p class="message error">Failed to load recipe details. Please try again.</p>';
  }
}

if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

// --- Build details + speech buttons (no inline JS) ---
function displayRecipeDetails(recipe) {
  // Build ingredients list
  const ingredientsList = [];
  for (let i = 1; i <= 20; i++) {
    const ingredient = recipe[`strIngredient${i}`]?.trim();
    const measure = recipe[`strMeasure${i}`]?.trim();
    if (ingredient) {
      ingredientsList.push(`${measure ? `${measure} ` : ""}${ingredient}`);
    } else {
      break;
    }
  }

  // Clean instruction text for speech (remove extra newlines/whitespace)
  const instructionsRaw = recipe.strInstructions || "Instructions not available.";
  const instructionsForSpeech = instructionsRaw.replace(/\s*\r?\n\s*/g, ". ").replace(/\s+/g, " ").trim();

  const categoryHTML = recipe.strCategory ? `<h3>Category: ${recipe.strCategory}</h3>` : "";
  const areaHTML = recipe.strArea ? `<h3>Area: ${recipe.strArea}</h3>` : "";

  const ingredientsHTML = ingredientsList.length
    ? `<h3>Ingredients</h3>
       <ul>${ingredientsList.map((i) => `<li>${i}</li>`).join("")}</ul>`
    : "";

  const instructionsHTML = `
    <h3>Instructions</h3>
    <p>${instructionsRaw ? instructionsRaw.replace(/\r?\n/g, "<br>") : "Instructions not available."}</p>
  `;

  const buttonsHTML = `
    <div class="button-row" style="display:flex; gap:10px; flex-wrap:wrap; margin-top:10px;">
      <button id="speak-ingredients-btn">🔊 Speak Ingredients</button>
      <button id="speak-instructions-btn">🔊 Speak Instructions</button>
      <button id="stop-speech-btn">⏹ Stop</button>
      ${recipe.strYoutube ? `<button><a href="${recipe.strYoutube}" target="_blank" style="color:inherit; text-decoration:none;">Watch on YouTube</a></button>` : ""}
      ${recipe.strSource ? `<button><a href="${recipe.strSource}" target="_blank" style="color:inherit; text-decoration:none;">View Original Source</a></button>` : ""}
    </div>
  `;

  modalContent.innerHTML = `
    <h2>${recipe.strMeal}</h2>
    <img src="${recipe.strMealThumb}" alt="${recipe.strMeal}">
    ${categoryHTML}
    ${areaHTML}
    ${ingredientsHTML}
    ${instructionsHTML}
    ${buttonsHTML}
  `;

  // Wire up speech buttons AFTER inserting HTML
  const speakIngredientsBtn = document.getElementById("speak-ingredients-btn");
  const speakInstructionsBtn = document.getElementById("speak-instructions-btn");
  const stopBtn = document.getElementById("stop-speech-btn");

  if (speakIngredientsBtn) {
    speakIngredientsBtn.addEventListener("click", () => {
      if (ingredientsList.length === 0) {
        speakText("No ingredients available.");
      } else {
        speakText(`Here are the ingredients: ${ingredientsList.join(". ")}.`);
      }
    });
  }

  if (speakInstructionsBtn) {
    speakInstructionsBtn.addEventListener("click", () => {
      speakText(`Here are the instructions: ${instructionsForSpeech}`);
    });
  }

  if (stopBtn) {
    stopBtn.addEventListener("click", stopSpeech);
  }
}