import { eq } from "drizzle-orm";
import { db } from "../database";
import { PARAMETER_CONFIGURATIONS } from "../database/schema";
import type { Config, SimpleRunConfig } from "../launcher-req";

function upsertConfigToDatabase(config: SimpleRunConfig): number {
    const record = db.insert(PARAMETER_CONFIGURATIONS).values({
        init_algorithm_type: config.init_algorithm.name,
        init_algorithm_config: config.init_algorithm,

        condition_type: config.limit_condition.name,
        condition_config: config.limit_condition,

        tabu_length: config.tabu_length
    })
        .onConflictDoNothing()
        .returning()
        .get();

    return record!.uid;
}

export function useConfig(input: number | Config): { uid: number; config: SimpleRunConfig } {
    let config!: Config;
    if (typeof input === "object")
        config = input;
    else {
        const res = db.select()
            .from(PARAMETER_CONFIGURATIONS)
            .where(eq(PARAMETER_CONFIGURATIONS.uid, input))
            .get()

        if (!res) throw "ID does not exist"

        config = {
            type: "simple",
            init_algorithm: res.init_algorithm_config,
            limit_condition: res.condition_config,
            tabu_length: res.tabu_length,
        }
    }

    if (config.type == "advanced") throw "Advanced config is currently unsupported";
    const uid = upsertConfigToDatabase(config)
    return { uid, config };
}