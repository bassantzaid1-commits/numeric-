const express = require("express");
const cors = require("cors");
const path = require("path");
const { evaluate, derivative } = require("mathjs");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

const round = (n, d = 4) => {
  if (typeof n !== "number" || isNaN(n)) return n;
  const p = Math.pow(10, d);
  return Math.round(n * p) / p;
};

app.post("/api/solve", (req, res) => {
  try {
    const { method, equation, v1, v2, eps, matrix: inputMatrix } = req.body;

    console.log(`🔍 SOLVING: ${method} | eq: ${equation}`);

    // Pre-process equation: replace ** with ^ for mathjs support
    const cleanEquation = equation ? equation.replace(/\*\*/g, "^") : "";

    const x0_val = Number(v1);
    const x1_val = Number(v2);
    const epsilon = Number(eps) || 0.001;

    const f = (x) => evaluate(cleanEquation, { x });

    let out = {
      steps: [],
      solution: [],
      cols: [],
      result: "",
      isMatrix: false,
    };

    let root = 0;

    if (method === "bisection") {
      out.cols = [
        "Iter",
        "Xl",
        "f(Xl)",
        "Xu",
        "f(Xu)",
        "Xr",
        "f(Xr)",
        "Error%",
      ];
      let xl = x0_val,
        xu = x1_val;
      let xr_old = null;

      for (let i = 0; i < 50; i++) {
        let fxl = f(xl),
          fxu = f(xu);
        let xr = (xl + xu) / 2;
        let fxr = f(xr);
        let rel_err =
          xr_old !== null ? Math.abs((xr - xr_old) / xr) * 100 : 100;

        out.steps.push({
          i: i,
          xl: round(xl),
          fxl: round(fxl),
          xu: round(xu),
          fxu: round(fxu),
          xr: round(xr),
          fxr: round(fxr),
          err: xr_old === null ? "----" : round(rel_err),
        });

        root = xr;
        if (rel_err < epsilon && xr_old !== null) break;

        if (fxl * fxr < 0) xu = xr;
        else xl = xr;
        xr_old = xr;
      }
    } else if (method === "falsePosition") {
      out.cols = [
        "Iter",
        "Xl",
        "f(Xl)",
        "Xu",
        "f(Xu)",
        "Xr",
        "f(Xr)",
        "Error%",
      ];
      let xl = x0_val,
        xu = x1_val;
      let xr_old = null;

      for (let i = 0; i < 50; i++) {
        let fxl = f(xl),
          fxu = f(xu);
        let xr = xu - (fxu * (xl - xu)) / (fxl - fxu);
        let fxr = f(xr);
        let rel_err =
          xr_old !== null ? Math.abs((xr - xr_old) / xr) * 100 : 100;

        out.steps.push({
          i: i,
          xl: round(xl),
          fxl: round(fxl),
          xu: round(xu),
          fxu: round(fxu),
          xr: round(xr),
          fxr: round(fxr),
          err: xr_old === null ? "----" : round(rel_err),
        });

        root = xr;
        if (rel_err < epsilon && xr_old !== null) break;

        if (fxl * fxr < 0) xu = xr;
        else xl = xr;
        xr_old = xr;
      }
    } else if (method === "fixedPoint") {
      out.cols = ["Iter", "Xi", "g(Xi)", "Error%"];
      let xi = x0_val;

      for (let i = 0; i < 50; i++) {
        let gxi = f(xi);
        let rel_err = i > 0 ? Math.abs((gxi - xi) / gxi) * 100 : 100;

        out.steps.push({
          i: i,
          xi: round(xi),
          gxi: round(gxi),
          err: i === 0 ? "----" : round(rel_err),
        });

        if (rel_err < epsilon && i > 0) {
          xi = gxi;
          break;
        }
        xi = gxi;
      }
      root = xi;
    } else if (method === "newton") {
      out.cols = ["Iter", "Xi", "f(Xi)", "f'(Xi)", "Xi+1", "Error%"];
      let xi = x0_val;
      const df = (x) => derivative(cleanEquation, "x").evaluate({ x });

      for (let i = 0; i < 50; i++) {
        let fxi = f(xi);
        let dfxi = df(xi);
        let x_next = xi - fxi / dfxi;
        let rel_err = i > 0 ? Math.abs((x_next - xi) / x_next) * 100 : 100;

        out.steps.push({
          i: i,
          xi: round(xi),
          fxi: round(fxi),
          dfxi: round(dfxi),
          x_next: round(x_next),
          err: i === 0 ? "----" : round(rel_err),
        });

        if (rel_err < epsilon && i > 0) {
          xi = x_next;
          break;
        }
        xi = x_next;
      }
      root = xi;
    } else if (method === "secant") {
      out.cols = ["Iter", "Xi-1", "f(Xi-1)", "Xi", "f(Xi)", "Xi+1", "Error%"];
      let x_prev = x0_val,
        xi = x1_val;

      for (let i = 0; i < 50; i++) {
        let f_prev = f(x_prev),
          fxi = f(xi);
        let x_next = xi - (fxi * (x_prev - xi)) / (f_prev - fxi);
        let rel_err = Math.abs((x_next - xi) / x_next) * 100;

        out.steps.push({
          i: i,
          x_prev: round(x_prev),
          f_prev: round(f_prev),
          xi: round(xi),
          fxi: round(fxi),
          x_next: round(x_next),
          err: round(rel_err),
        });

        root = x_next;
        if (rel_err < epsilon) break;
        x_prev = xi;
        xi = x_next;
      }
    } else if (method === "gaussElimination") {
      out.isMatrix = true;
      let matrix = JSON.parse(JSON.stringify(inputMatrix));
      let n = matrix.length;

      out.steps.push({
        name: "Initial Matrix",
        matrix: JSON.parse(JSON.stringify(matrix)),
      });

      for (let i = 0; i < n; i++) {
        let max = i;
        for (let k = i + 1; k < n; k++) {
          if (Math.abs(matrix[k][i]) > Math.abs(matrix[max][i])) max = k;
        }
        if (max !== i) {
          [matrix[i], matrix[max]] = [matrix[max], matrix[i]];
          out.steps.push({
            name: `Pivot: Swap Row ${i + 1} and Row ${max + 1}`,
            matrix: JSON.parse(JSON.stringify(matrix)),
          });
        }

        for (let k = i + 1; k < n; k++) {
          let factor = matrix[k][i] / matrix[i][i];
          for (let j = i; j <= n; j++) {
            matrix[k][j] = round(matrix[k][j] - factor * matrix[i][j], 6);
          }
          out.steps.push({
            name: `R${k + 1} = R${k + 1} - (${round(factor)}) * R${i + 1}`,
            matrix: JSON.parse(JSON.stringify(matrix)),
          });
        }
      }

      let x = new Array(n).fill(0);
      for (let i = n - 1; i >= 0; i--) {
        let sum = 0;
        for (let j = i + 1; j < n; j++) {
          sum += matrix[i][j] * x[j];
        }
        x[i] = round((matrix[i][n] - sum) / matrix[i][i]);
      }

      out.solution = x;
      out.result = x.map((val, idx) => `X${idx + 1} = ${val}`).join(", ");
    } else if (method === "gaussJordan") {
      out.isMatrix = true;
      let matrix = JSON.parse(JSON.stringify(inputMatrix));
      let n = matrix.length;

      out.steps.push({
        name: "Initial Matrix",
        matrix: JSON.parse(JSON.stringify(matrix)),
      });

      for (let i = 0; i < n; i++) {
        // Pivot
        let factor = matrix[i][i];
        for (let j = i; j <= n; j++) {
          matrix[i][j] = round(matrix[i][j] / factor, 6);
        }
        out.steps.push({
          name: `Normalize Row ${i + 1} (Divide by ${round(factor)})`,
          matrix: JSON.parse(JSON.stringify(matrix)),
        });

        for (let k = 0; k < n; k++) {
          if (k !== i) {
            let f = matrix[k][i];
            for (let j = i; j <= n; j++) {
              matrix[k][j] = round(matrix[k][j] - f * matrix[i][j], 6);
            }
            out.steps.push({
              name: `R${k + 1} = R${k + 1} - (${round(f)}) * R${i + 1}`,
              matrix: JSON.parse(JSON.stringify(matrix)),
            });
          }
        }
      }

      let x = matrix.map((row) => round(row[n]));
      out.solution = x;
      out.result = x.map((val, idx) => `X${idx + 1} = ${val}`).join(", ");
    } else if (method === "lu") {
      out.isMatrix = true;
      let A = inputMatrix.map((row) => row.slice(0, -1));
      let b = inputMatrix.map((row) => row[row.length - 1]);
      let n = A.length;
      let L = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
      );
      let U = Array.from({ length: n }, () => new Array(n).fill(0));

      for (let i = 0; i < n; i++) {
        for (let k = i; k < n; k++) {
          let sum = 0;
          for (let j = 0; j < i; j++) sum += L[i][j] * U[j][k];
          U[i][k] = round(A[i][k] - sum, 6);
        }
        for (let k = i + 1; k < n; k++) {
          let sum = 0;
          for (let j = 0; j < i; j++) sum += L[k][j] * U[j][i];
          L[k][i] = round((A[k][i] - sum) / U[i][i], 6);
        }
      }

      out.steps.push({ name: "Matrix L", matrix: L });
      out.steps.push({ name: "Matrix U", matrix: U });

      // Ly = b
      let y = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let j = 0; j < i; j++) sum += L[i][j] * y[j];
        y[i] = round(b[i] - sum, 6);
      }
      // Ux = y
      let x = new Array(n).fill(0);
      for (let i = n - 1; i >= 0; i--) {
        let sum = 0;
        for (let j = i + 1; j < n; j++) sum += U[i][j] * x[j];
        x[i] = round((y[i] - sum) / U[i][i]);
      }

      out.solution = x;
      out.result = x.map((val, idx) => `X${idx + 1} = ${val}`).join(", ");
    } else if (method === "cramer") {
      out.isMatrix = true;
      let A = inputMatrix.map((row) => row.slice(0, -1));
      let b = inputMatrix.map((row) => row[row.length - 1]);
      let n = A.length;

      const det = (m) => {
        if (m.length === 1) return m[0][0];
        if (m.length === 2) return m[0][0] * m[1][1] - m[0][1] * m[1][0];
        return m[0].reduce(
          (s, v, i) =>
            s +
            (i % 2 ? -1 : 1) *
              v *
              det(m.slice(1).map((r) => r.filter((_, j) => i !== j))),
          0,
        );
      };

      let detA = det(A);
      out.steps.push({ name: `Determinant(A) = ${round(detA)}`, matrix: A });

      if (Math.abs(detA) < 1e-10) {
        throw new Error(
          "Determinant is zero, Cramer's rule cannot be applied.",
        );
      }

      let x = [];
      for (let i = 0; i < n; i++) {
        let Ai = A.map((row, rIdx) =>
          row.map((val, cIdx) => (cIdx === i ? b[rIdx] : val)),
        );
        let detAi = det(Ai);
        out.steps.push({
          name: `Matrix A${i + 1} (Det = ${round(detAi)})`,
          matrix: Ai,
        });
        x.push(round(detAi / detA));
      }

      out.solution = x;
      out.result = x.map((val, idx) => `X${idx + 1} = ${val}`).join(", ");
    }

    if (!out.isMatrix) {
      out.solution = [round(root)];
      out.result = `Root = ${round(root)}`;
    }

    res.json(out);
  } catch (e) {
    console.error("💥 ERROR:", e.message);
    res.status(400).json({ error: e.message });
  }
});

app.listen(5000, () => console.log("✅ Server http://localhost:5000"));
