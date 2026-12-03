import { canonicalCircuit, parseCounts, totalShots } from "./canonical";

const maxQubits = 12;
const maxClassicalBits = 64;
const maxOperations = 64;
const gatePattern = /^(h|x|y|z|s|t|cx|cz|rx|ry|rz|CX)(?:\s*\(([^()]*)\)\s*|\s+)(.+)$/u;
const number = "(?:(?:0|[1-9][0-9]*)(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?";
const anglePattern = new RegExp(`^-?\\s*((?:(${number})\\s*\\*\\s*)?pi|${number})(?:\\s*\\/\\s*(${number}))?$`, "u");
const reservedNames = new Set(["barrier", "creg", "gate", "if", "include", "measure", "opaque", "pi", "qreg", "reset"]);

type RegisterKind = "qreg" | "creg";
type Register = { kind: RegisterKind; size: number; offset: number };
type Registers = Map<string, Register>;

export type CircuitOperation = {
  gate: string;
  qubits: number[];
  bit?: string;
  parameter?: string;
  layer: number;
};

type UnscheduledOperation = Omit<CircuitOperation, "layer">;

export type CircuitDiagram = {
  qubits: string[];
  columns: CircuitOperation[][];
  depth: number;
};

function resolveOperand(reference: string, kind: RegisterKind, registers: Registers) {
  const match = /^([a-z][a-zA-Z0-9_]*)(?:\s*\[\s*(0|[1-9][0-9]*)\s*\])?$/u.exec(reference.trim());
  const name = match?.[1] ?? "";
  const register = registers.get(name);
  const index = match?.[2] === undefined ? null : Number(match[2]);
  if (!register || register.kind !== kind || (index !== null && index >= register.size)) {
    const operand = kind === "qreg" ? "qubit" : "classical bit";
    throw new Error(`The circuit has an invalid ${operand} reference.`);
  }
  return { name, ...register, index };
}

function parseMeasurement(statement: string, registers: Registers): UnscheduledOperation[] {
  const match = /^measure\s+(.+?)\s*->\s*(.+)$/u.exec(statement);
  if (!match) throw new Error("Expected a measurement with a classical bit or register target.");
  const qubit = resolveOperand(match[1], "qreg", registers);
  const bit = resolveOperand(match[2], "creg", registers);
  const operation = (qubitIndex: number, bitIndex: number) => ({
    gate: "measure", qubits: [qubit.offset + qubitIndex], bit: `${bit.name}[${bitIndex}]`,
  });
  if (qubit.index !== null && bit.index !== null) return [operation(qubit.index, bit.index)];
  if (qubit.index !== null || bit.index !== null || qubit.size !== bit.size) {
    throw new Error("Whole-register measurement requires matching register sizes.");
  }
  return Array.from({ length: qubit.size }, (_, index) => operation(index, index));
}

function parseGate(statement: string, registers: Registers, hasGateLibrary: boolean): UnscheduledOperation {
  const match = gatePattern.exec(statement);
  if (!match) {
    const keyword = /^[a-zA-Z0-9_]{1,24}/u.exec(statement)?.[0];
    throw new Error(`Unsupported or invalid circuit statement${keyword ? ` ${keyword}` : ""}.`);
  }
  const [, sourceGate, rawParameter, references] = match;
  if (sourceGate !== "CX" && !hasGateLibrary) throw new Error('This gate requires include "qelib1.inc".');
  const gate = sourceGate.toLowerCase();
  const parameter = rawParameter?.trim();
  if (gate === "rx" || gate === "ry" || gate === "rz") {
    const angle = parameter && parameter.length <= 80 ? anglePattern.exec(parameter) : null;
    if (!angle) throw new Error("Rotation previews require a decimal or a simple multiple or fraction of pi.");
    const numerator = angle[1].endsWith("pi") ? Number(angle[2] ?? 1) * Math.PI : Number(angle[1]);
    const denominator = Number(angle[3] ?? 1);
    if (!Number.isFinite(denominator) || !Number.isFinite(numerator / denominator)) {
      throw new Error("The rotation angle is out of range.");
    }
  } else if (parameter !== undefined) throw new Error(`The ${gate} gate takes no parameters.`);

  const operands = references.split(",");
  if (operands.length !== (gate === "cx" || gate === "cz" ? 2 : 1)) {
    throw new Error(`The ${gate} gate has the wrong number of qubit operands.`);
  }
  const qubits = operands.map((reference) => {
    const operand = resolveOperand(reference, "qreg", registers);
    if (operand.index === null) throw new Error("Gate previews require indexed qubits.");
    return operand.offset + operand.index;
  });
  if (qubits.length === 2 && qubits[0] === qubits[1]) throw new Error(`The ${gate} gate requires distinct qubits.`);
  return parameter === undefined ? { gate, qubits } : { gate, qubits, parameter };
}

export function parseCircuitDiagram(text: string): CircuitDiagram {
  const statements = canonicalCircuit(text).replace(/\/\/[^\r\n]*/gu, "").split(";");
  if (statements.pop()?.trim()) throw new Error("End each circuit statement with a semicolon.");
  if (!/^OPENQASM\s+2\.0$/u.test(statements.shift()?.trim() ?? "")) {
    throw new Error("The circuit preview supports OpenQASM 2.0.");
  }

  const registers: Registers = new Map();
  const qubits: string[] = [];
  const columns: CircuitOperation[][] = [];
  const lastLayer = new Map<number | string, number>();
  let hasGateLibrary = false;
  let classicalBits = 0;
  let operationCount = 0;
  let depth = 0;

  for (const rawStatement of statements) {
    const statement = rawStatement.trim().replace(/\s+/gu, " ");
    if (/^include\s+"qelib1\.inc"$/u.test(statement) && !hasGateLibrary) {
      hasGateLibrary = true;
      continue;
    }
    const declaration = /^(qreg|creg)\s+([a-z][a-zA-Z0-9_]*)\s*\[\s*([1-9][0-9]*)\s*\]$/u.exec(statement);
    if (declaration) {
      const kind = declaration[1] === "qreg" ? "qreg" : "creg";
      const name = declaration[2];
      const size = Number(declaration[3]);
      if (registers.has(name) || reservedNames.has(name)) throw new Error("Use distinct, unreserved register names.");
      if (kind === "qreg") {
        if (qubits.length + size > maxQubits) throw new Error(`The circuit preview supports at most ${maxQubits} qubits.`);
        registers.set(name, { kind, size, offset: qubits.length });
        for (let index = 0; index < size; index++) qubits.push(`${name}[${index}]`);
      } else {
        if (classicalBits + size > maxClassicalBits) throw new Error(`The circuit preview supports at most ${maxClassicalBits} classical bits.`);
        registers.set(name, { kind, size, offset: classicalBits });
        classicalBits += size;
      }
      continue;
    }

    const operations = /^measure\b/u.test(statement)
      ? parseMeasurement(statement, registers)
      : [parseGate(statement, registers, hasGateLibrary)];
    operationCount += operations.length;
    if (operationCount > maxOperations) throw new Error(`The circuit preview supports at most ${maxOperations} operations.`);
    columns.push(operations.map((operation) => {
      const wires = operation.bit ? [...operation.qubits, operation.bit] : operation.qubits;
      const layer = 1 + Math.max(...wires.map((wire) => lastLayer.get(wire) ?? 0));
      for (const wire of wires) lastLayer.set(wire, layer);
      depth = Math.max(depth, layer);
      return { ...operation, layer };
    }));
  }

  if (!qubits.length) throw new Error("Declare at least one qubit to preview a circuit.");
  return { qubits, columns, depth };
}

export function summarizeCounts(text: string) {
  const counts = parseCounts(text);
  const total = totalShots(counts);
  const rows = Object.keys(counts).sort().map((bitstring) => {
    const count = counts[bitstring];
    return { bitstring, count, probability: total > 0 ? count / total : null };
  });
  return { rows, total };
}
