import type {profitScenario} from './nativeProfitTools.mjs';
type Input={revenuePence:number|null;recordedPence:number|null;otherCost:unknown;marginPercent:unknown;remainingHours:unknown;hourlyCost:unknown};
export function profitLabourScenario(input:Input):{state:'incomplete'}|{state:'invalid'}|{state:'unavailable'}|{state:'ready';scenario:NonNullable<ReturnType<typeof profitScenario>>;labourPence:number;otherPence:number;hasLabour:boolean;availableBeforeLabour:number|null;maxHoursHundredths:number|null};
