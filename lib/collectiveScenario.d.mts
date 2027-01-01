type ScenarioInput={revenue:unknown;variable:unknown;fixed:unknown;count:unknown;advertised?:unknown;target?:unknown;interested?:unknown};
type ScenarioRow={count:number;revenuePence:number;costPence:number;balancePence:number;neededPence:number};
export function collectiveCostScenario(input:ScenarioInput):{state:'invalid'}|{state:'incomplete'}|{state:'ready';contributionPence:number;breakEven:number|null;scenario:ScenarioRow;options:ScenarioRow[];netExceedsAdvertised:boolean};
export function collectiveOfferPriceReview(offers:Record<string,unknown>[],options?:{complete?:boolean}):{includedCount:number;unavailable:number;unconfirmed:number;conflicts:number;complete:boolean;lowest:number|null;highest:number|null};
