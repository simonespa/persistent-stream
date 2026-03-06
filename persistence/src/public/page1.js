const worker = new Worker("/worker.js");

const num1 = document.getElementById("num1");
const num2 = document.getElementById("num2");
const operand = document.getElementById("operand");
const result = document.getElementById("result");
const historyList = document.getElementById("history-list");
const clearHistory = document.getElementById("clear-history");

const STORAGE_NAME = "calculator";

function loadFromStorage() {
  const savedData = JSON.parse(localStorage.getItem(STORAGE_NAME));

  if (savedData) {
    num1.value = savedData.num1;
    num2.value = savedData.num2;
    operand.value = savedData.operand;

    const fragment = document.createDocumentFragment();

    for (let element of savedData.historyList) {
      let li = document.createElement("li");
      li.textContent = element;
      fragment.appendChild(li);
    }

    historyList.replaceChildren(fragment);
  }
}

loadFromStorage();

document.addEventListener("visibilitychange", (event) => {
  if (document.visibilityState == "visible") {
    loadFromStorage();
  }
});

clearHistory.addEventListener("click", () => {
  historyList.replaceChildren();
  localStorage.removeItem(STORAGE_NAME);
});

document.getElementById("calculate").addEventListener("click", () => {
  worker.postMessage({
    num1: num1.value,
    num2: num2.value,
    operand: operand.value,
  });
});

worker.addEventListener("message", (event) => {
  result.value = event.data;

  const li = document.createElement("li");
  li.textContent = `${num1.value} ${operand.value} ${num2.value} = ${event.data}`;

  historyList.appendChild(li);

  localStorage.setItem(
    STORAGE_NAME,
    JSON.stringify({
      num1: num1.value,
      num2: num2.value,
      operand: operand.value,
      historyList: Array.from(historyList.children).map(
        (child) => child.textContent
      ),
    })
  );
});
