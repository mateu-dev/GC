export type Result<T = number> = {
    _id: number,
    input_file: T,
    num_colors_result: number,
    time_taken: number,
    experiment_id: number,
    max_iter_between: number,
    max_time_between: number
}

export type Input = {
    _id: number,
    filename: string,
    vertex_count: number,
    optimal_result: number
}