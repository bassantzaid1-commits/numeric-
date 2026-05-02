// ========================================
// NUMERICAL ANALYSIS SOLVER - COMPLETE
// ========================================

// DOM Elements
const methodSelect = document.getElementById("methodSelect");
const normalInputs = document.getElementById("normalInputs");
const matrixArea = document.getElementById("matrixInputArea");
const eqInput = document.getElementById("eq");
const v1Input = document.getElementById("v1");
const v2Input = document.getElementById("v2");
const epsInput = document.getElementById("eps");
const runBtn = document.getElementById("runBtn");
const resultArea = document.getElementById("resultArea");
const stepsArea = document.getElementById("matrixStepsArea");
const solArea = document.getElementById("finalSolutionArea");

// Method selector
methodSelect.addEventListener("change", function () {
  const method = this.value;
  const isMatrix = ["gaussElimination", "cramer", "lu", "gaussJordan"].includes(method);

  normalInputs.style.display = isMatrix ? "none" : "block";
  matrixArea.style.display = isMatrix ? "block" : "none";

  // Single vs double input
  const singleInputMethods = ["newton", "fixedPoint"];
  const showV2 = !singleInputMethods.includes(method);

  v2Input.style.display = showV2 ? "block" : "none";

  // Placeholders
  if (singleInputMethods.includes(method)) {
    v1Input.placeholder = "Initial guess X₀";
  } else if (["bisection", "falsePosition"].includes(method)) {
    v1Input.placeholder = "Xl (lower)";
    v2Input.placeholder = "Xu (upper)";
  } else {
    v1Input.placeholder = "X₀";
    v2Input.placeholder = "X₁";
  }
});

// Calculate button
runBtn.addEventListener("click", async function () {
  try {
    runBtn.disabled = true;
    runBtn.textContent = "Calculating...";

    const method = methodSelect.value;
    const equation = eqInput.value.trim();
    const v1 = parseFloat(v1Input.value) || 2; // ✅ Default 2 مش 0!
    const v2 = parseFloat(v2Input.value) || 3;
    const eps = parseFloat(epsInput.value) || 0.001;

    console.log(`🚀 ${method.toUpperCase()}: ${equation}`);
    console.log(`📊 v1=${v1}, v2=${v2}, eps=${eps}`);

    const isMatrix = ["gaussElimination", "cramer", "lu", "gaussJordan"].includes(method);
    if (!isMatrix && !equation) throw new Error("Enter equation!");
    const payload = {
      method,
      equation,
      v1: v1, // ✅ Number مش string
      v2: v2,
      eps: eps,
      matrix: isMatrix ? getMatrixInputs() : [],
    };

    console.log("📤 Sending:", payload);

    const response = await axios.post(
      "http://127.0.0.1:5000/api/solve",
      payload,
    );
    console.log("📥 Received:", response.data);

    displayResults(response.data);
  } catch (error) {
    console.error("❌ Error:", error);
    const msg = error.response?.data?.error || error.message || "Network error: Make sure server.js is running!";
    alert(`❌ ${msg}`);
  } finally {
    runBtn.disabled = false;
    runBtn.textContent = "Calculate";
  }
});

// Matrix input reader
function getMatrixInputs() {
  return [
    [
      parseFloat(document.querySelector(".m11")?.value || 0),
      parseFloat(document.querySelector(".m12")?.value || 0),
      parseFloat(document.querySelector(".m13")?.value || 0),
      parseFloat(document.querySelector(".b1")?.value || 0),
    ],
    [
      parseFloat(document.querySelector(".m21")?.value || 0),
      parseFloat(document.querySelector(".m22")?.value || 0),
      parseFloat(document.querySelector(".m23")?.value || 0),
      parseFloat(document.querySelector(".b2")?.value || 0),
    ],
    [
      parseFloat(document.querySelector(".m31")?.value || 0),
      parseFloat(document.querySelector(".m32")?.value || 0),
      parseFloat(document.querySelector(".m33")?.value || 0),
      parseFloat(document.querySelector(".b3")?.value || 0),
    ],
  ];
}

// Display results
function displayResults(data) {
  stepsArea.innerHTML = "";
  resultArea.style.display = "block";

  if (data.isMatrix) {
    // Matrix results
    data.steps.forEach((step, i) => {
      const title = step.name || `Step ${i + 1}`;
      drawMatrixTable(step.matrix || step, title, stepsArea);
    });
  } else {
    // Numeric table
    let table = document.createElement("table");
    table.className = "result-table";
    table.innerHTML = `
            <thead><tr>${data.cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
            <tbody>${data.steps
              .map(
                (row) =>
                  `<tr>${Object.values(row)
                    .map(
                      (v) =>
                        `<td>${Number.isFinite(v) ? v.toFixed(4) : v}</td>`,
                    )
                    .join("")}</tr>`,
              )
              .join("")}</tbody>
        `;
    stepsArea.appendChild(table);
  }

  // Solution
// Solution
const root = data.solution?.[0];
const isMatrix = data.isMatrix;

if (!isMatrix && root === undefined) {
  solArea.innerHTML = `<h3>❌ No solution</h3>`;
  return;
}

if (isMatrix) {
  solArea.innerHTML = `
    <div class="solution-card">
        <h3>✅ Final Solution</h3>
        <div class="root-display">${data.result}</div>
    </div>
  `;
} else {
  solArea.innerHTML = `
    <div class="solution-card">
        <h3>✅ Final Root: ${root.toFixed(4)}</h3>
        <div class="root-display">${data.result}</div>
    </div>
  `;
}
}

// Matrix table drawer
function drawMatrixTable(matrix, title, container) {
  const div = document.createElement("div");
  div.className = "matrix-container";
  div.innerHTML = `
        <h4>${title}</h4>
        <table class="matrix-table">${matrix
          .map(
            (row) =>
              `<tr>${row.map((v) => `<td>${v.toFixed(4)}</td>`).join("")}</tr>`,
          )
          .join("")}</table>
    `;
  container.appendChild(div);
}

// Keyboard support
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.target.closest("input")) {
    runBtn.click();
  }
});

// Auto examples
v1Input.value = "2";
eqInput.value = "(x^2 + 4)/5"; // Fixed point example
