#include "Graph.h"
#include "Measure.h"
#include "ProblemLoader.h"
#include "StopConditions.h"
#include "TabuSearch.h"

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
	IterationLimitCondition condition(1000);
	GreedyColoring initial;
	TabuSearch algorithm{ *graph, condition, initial };
	int result = -1;
	auto algorithm_time = RunDuration<std::chrono::nanoseconds>([&]() {
		result = algorithm();
		});

	// OUTPUT
	std::cout << "PROBLEM: " << problem_filepath << "\n";
	std::cout << "LOAD_TIME: " << loader_time << "\n";
	std::cout << "TOTAL_ALGORITHM_TIME: " << algorithm_time << "\n";
	std::cout << "FINAL_RESULT: " << result << "\n";

	return 0;
}