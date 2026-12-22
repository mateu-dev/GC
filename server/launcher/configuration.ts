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
        .onConflictDoUpdate({
            target: [
                PARAMETER_CONFIGURATIONS.condition_config,
                PARAMETER_CONFIGURATIONS.init_algorithm_config,
                PARAMETER_CONFIGURATIONS.tabu_length
            ],
            set: {
                updatedAt: new Date()
            }
        })
        .returning()
        .get();

    return record.uid;
}

export function useConfig(input: number | Config): { uid: number; config: SimpleRunConfig } {
    let config!: Config;
    let uid!: number;
    if (typeof input === "object") {
        if (input.type == "advanced") throw "Advanced config is currently unsupported";
        config = input;
        uid = upsertConfigToDatabase(config);
    }
    else {
        const res = db.select()
            .from(PARAMETER_CONFIGURATIONS)
            .where(eq(PARAMETER_CONFIGURATIONS.uid, input))
            .get()

        if (!res) throw "ID does not exist"

        uid = res.uid
        config = {
            type: "simple",
            init_algorithm: res.init_algorithm_config,
            limit_condition: res.condition_config,
            tabu_length: res.tabu_length,
        }
    }

    return { uid, config };
}