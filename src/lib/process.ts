import { spawn, spawnSync } from "bun"
const NODE_IMAGE = "node:lts-alpine3.23"
export const processTwoSumJSwithDocker = async (target: number, nums: number[], code: string, maxTime: number, expected_output: string, full_input: string, full_output: string) => {
    let isTimedOut = false;
    const finalCode = `${code} console.log(...twoSum([${nums.join(",")}], ${target}));`;
    const docker_process = spawn(["docker", "run", "--rm", NODE_IMAGE, "node", "-e", finalCode]);
    const killer = setTimeout(() => { isTimedOut = true;}, maxTime);
    const output = await docker_process.stdout.text();
    clearTimeout(killer);
    
    if (isTimedOut) {
        return {
            status: "time_limit_exceeded"
        }
    }
    else if (docker_process.exitCode == 1 || !(/^\d+ \d+$/.test(output.trim()))) {
        return {
            status: "runtime_error"
        }
    }
    else if (output.trim() == expected_output) {
        return {
            status: "accepted"
        }
    }
    else {
        return {
            status: "wrong_answer"
        }
    }
    
}