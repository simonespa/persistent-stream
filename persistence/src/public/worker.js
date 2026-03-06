function sum(a, b) {
  return a + b;
}

function subtract(a, b) {
  return a - b;
}

function multiply(a, b) {
  return a * b;
}

function divide(a, b) {
  if (b === 0) {
    throw new Error("Cannot divide by zero");
  }
  return a / b;
}

self.onmessage = (event) => {
  const {num1, num2, operand } = event.data;

  let result;

  switch (operand) {
    case "+":
      result = sum(Number(num1), Number(num2));
      break;
    case "-":
      result = subtract(Number(num1), Number(num2));
      break;
    case "*":
      result = multiply(Number(num1), Number(num2));
      break;
    case "/":
      try {
        result = divide(Number(num1), Number(num2));
      } catch (error) {
        result = error.message;
      }
      break;
    default:
      result = "Invalid operand";
  }

  self.postMessage(result);
}
