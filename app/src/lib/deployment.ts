import { parseDeployment, type Deployment } from "./config";

const files = import.meta.glob("../../../deployments/testnet.json", { eager: true, import: "default" });
const [file] = Object.values(files);

function loadDeployment(): { deployment: Deployment | null; deploymentError: string | null } {
  if (file === undefined) return { deployment: null, deploymentError: "Deployment on QoreChain diana is pending." };
  try {
    return { deployment: parseDeployment(file), deploymentError: null };
  } catch (error) {
    return { deployment: null, deploymentError: error instanceof Error ? error.message : "The deployment file could not be read." };
  }
}

export const { deployment, deploymentError } = loadDeployment();
