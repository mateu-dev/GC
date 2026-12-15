#include "Graph.h"
#include "Measure.h"
#include "ProblemLoader.h"
#include "Registry.h"
#include "StopConditions.h"
#include "TabuSearch.h"

#include "InitialColoring.h"
#include <chrono>
#include <iostream>
#include <memory>
#include <string>
#include <utility>
#include <vector>

int main(int argc, char* argv[]) {
	Registry<InitialColoringAlgorithm> initial_colorings;
	initial_colorings.Register<GreedyColoring>("greedy", {});
	initial_colorings.Register<RandomColoring, int>("random", { "seed" });

	Registry<RunCondition> conditions;
	conditions.Register<IterationLimitCondition, int>("iterations", { "iterations" });
	conditions.Register<TimeLimitCondition, int>("time", { "time" });

	if (argc < 2) return 1;

	const std::string problem_filepath = argv[1];
	std::vector<std::string> selections;
	for (int i = 2; i < argc; ++i) selections.emplace_back(argv[i]);

	std::unique_ptr<InitialColoringAlgorithm> initial_coloring;
	std::unique_ptr<RunCondition> condition;
	try {
		if (selections.empty()) {
			initial_coloring = initial_colorings.Create("random");
			condition = conditions.Create("iterations", { "5000" });
		}
		else {
			std::size_t consumed = 0;
			std::vector<std::string> remaining(selections.begin() + 1, selections.end());
			initial_coloring = initial_colorings.Create(selections.front(), remaining, consumed);

			if (consumed == remaining.size()) {
				condition = conditions.Create("iterations", { "5000" });
			}
			else {
				const std::size_t condition_name_index = consumed + 1;
				const std::string& condition_name = selections[condition_name_index];
				std::vector<std::string> condition_arguments(
					selections.begin() + static_cast<std::ptrdiff_t>(condition_name_index + 1), selections.end());
				std::size_t condition_consumed = 0;
				condition = conditions.Create(condition_name, condition_arguments, condition_consumed);
				if (condition_consumed != condition_arguments.size()) {
					throw RegistryError("Unexpected argument after run condition '" + condition_name + "'");
				}
			}
		}
	}
	catch (const RegistryError& error) {
		std::cerr << "Argument error: " << error.what() << "\n";
		return 1;
	}

	// LOAD GRAPH FROM FILE
	std::unique_ptr<Graph> graph;
	auto loader_time = RunDuration<std::chrono::nanoseconds>([&]() {
		graph = std::move(Load(problem_filepath));
		});

	// RUN ALGORITHM
	TabuSearch algorithm{ *graph, *condition, *initial_coloring };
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