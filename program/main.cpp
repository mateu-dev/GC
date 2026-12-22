#include "Graph.h"
#include "Measure.h"
#include "ProblemLoader.h"
#include "lib/Registry.h"
#include "StopConditions.h"
#include "TabuSearch.h"

#include "InitialColoring.h"
#include <chrono>
#include <charconv>
#include <iostream>
#include <memory>
#include <string>
#include <utility>
#include <vector>

int main(int argc, char* argv[]) {
	Registry<InitialColoringAlgorithm> initial_colorings;
	initial_colorings.Register<GreedyColoring>("greedy", {});
	initial_colorings.Register<NaiveColoring>("naive", {});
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
	int tabu_length = 10;
	try {
		if (selections.empty()) {
			initial_coloring = initial_colorings.Create("random");
			condition = conditions.Create("iterations", { "5000" });
		}
		else {
			std::size_t consumed = 0;
			std::vector<std::string> remaining(selections.begin() + 1, selections.end());
			initial_coloring = initial_colorings.Create(selections.front(), remaining, consumed);
			std::vector<std::string> additional(
				remaining.begin() + static_cast<std::ptrdiff_t>(consumed), remaining.end());

			if (additional.empty()) {
				condition = conditions.Create("iterations", { "5000" });
			}
			else if (!conditions.Has(additional.front())) {
				if (additional.size() != 1) {
					throw RegistryError("Unexpected argument after initial coloring algorithm");
				}
				auto result = std::from_chars(additional.front().data(),
					additional.front().data() + additional.front().size(), tabu_length);
				if (result.ec != std::errc{} || result.ptr != additional.front().data() + additional.front().size()
					|| tabu_length <= 0) {
					throw RegistryError("Invalid tabu length: '" + additional.front() + "'");
				}
				condition = conditions.Create("iterations", { "5000" });
			}
			else {
				const std::string& condition_name = additional.front();
				std::vector<std::string> condition_arguments(additional.begin() + 1, additional.end());
				std::size_t condition_consumed = 0;
				condition = conditions.Create(condition_name, condition_arguments, condition_consumed);
				if (condition_arguments.size() - condition_consumed > 1) {
					throw RegistryError("Unexpected argument after run condition '" + condition_name + "'");
				}
				if (condition_consumed < condition_arguments.size()) {
					const std::string& tabu_length_argument = condition_arguments[condition_consumed];
					auto result = std::from_chars(tabu_length_argument.data(),
						tabu_length_argument.data() + tabu_length_argument.size(), tabu_length);
					if (result.ec != std::errc{} || result.ptr != tabu_length_argument.data() + tabu_length_argument.size()
						|| tabu_length <= 0) {
						throw RegistryError("Invalid tabu length: '" + tabu_length_argument + "'");
					}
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
	TabuSearch algorithm{ *graph, *condition, *initial_coloring, tabu_length };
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