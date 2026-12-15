#include "Graph.h"
#include "Measure.h"
#include "ProblemLoader.h"
#include "StopConditions.h"
#include "TabuSearch.h"

#include "InitialColoring.h"
#include <chrono>
#include <iostream>
#include <memory>
#include <utility>


/*
* Arguments: <problem_filepath>
*/
int main(int argc, char* argv[]) {
	// PARSE ARGUMENTS
	const char* problem_filepath = argv[1];

	// LOAD GRAPH FROM FILE
	std::unique_ptr<Graph> graph;
	auto loader_time = RunDuration<std::chrono::nanoseconds>([&]() {
		graph = std::move(Load(problem_filepath));
		});

	// RUN ALGORITHM
	IterationLimitCondition condition(5000);
	RandomColoring initial;
	TabuSearch algorithm{ *graph, condition, initial };
	int result = -1;
	auto algorithm_time = RunDuration<std::chrono::nanoseconds>([&]() {
		result = algorithm();
		});

	// OUTPUT
	std::cout << "PROBLEM: " << problem_filepath << "\n";
	std::cout << "VERT_COUNT: " << graph->GetVertexCount() << "\n";
	std::cout << "LOAD_TIME_NS: " << loader_time << "\n";
	std::cout << "TOTAL_ALGORITHM_TIME_NS: " << algorithm_time << "\n";
	std::cout << "ALGORITHM_LIMIT_CONDITION: " << algorithm.analytics.limit_condition << "\n";
	std::cout << "INITIAL_COLORING_ALGORITHM: " << algorithm.analytics.initial_coloring_algorithm << "\n";
	std::cout << "INITIAL_COLORING_TIME_NS: " << algorithm.analytics.initial_coloring_time_ns << "\n";
	std::cout << "INITIAL_RESULT: " << algorithm.analytics.initial_color_count << "\n";
	std::cout << "INITIAL_COLLISIONS: " << algorithm.analytics.initial_coloring_collisions << "\n";
	std::cout << "FINAL_RESULT: " << result << "\n";
	std::cout << "FINAL_COLLISIONS: " << graph->GetCollisions() << "\n";

	auto snapshot_count = algorithm.GetColoringHistory().Size();
	std::cout << "SNAPSHOT_COUNT: " << snapshot_count << "\n";
	std::cout << "SNAPSHOTS: [";
	for (std::size_t i = 0; i < snapshot_count; i++) {
		if (i > 0) std::cout << ",";
		std::cout << algorithm.GetColoringHistory().SerializeAsCharArray(static_cast<int>(i));
	}
	std::cout << "]\n";

	return 0;
}