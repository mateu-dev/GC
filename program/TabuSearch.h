#ifndef TABUSEARCH_H
#define TABUSEARCH_H

#include "ColoringHistory.h"
#include "Graph.h"
#include "InitialColoring.h"
#include "Measure.h"
#include "StopConditions.h"
#include <chrono>

struct RunAnalytics {
	const char* limit_condition;

	const char* initial_coloring_algorithm;
	int initial_color_count = -1;
	double initial_coloring_time_ns;
	int initial_coloring_collisions = -1;
};

class GCAlgorithmInstance {
protected:
	using Clock = std::chrono::steady_clock;

	Graph& graph;
	RunCondition& run_condition;
	InitialColoringAlgorithm& initial_coloring_algorithm;

	ColoringHistory coloring_history;

	GCAlgorithmInstance(Graph& graph, RunCondition& run_condition, InitialColoringAlgorithm& init_col_alg) :
		graph(graph),
		run_condition(run_condition),
		initial_coloring_algorithm(init_col_alg) {
		analytics.initial_coloring_algorithm = initial_coloring_algorithm.GetName();
	}
	virtual void run() = 0;

	// Utilities
	int SaveColoring();
	void RestoreLastColoring();
	void RestoreColoring(const int& cid);
public:
	RunAnalytics analytics;

	int operator ()() {
		analytics.limit_condition = run_condition.GetName();
		run_condition.Reset();
		analytics.initial_coloring_time_ns = RunDuration<std::chrono::nanoseconds>([&]() {
			initial_coloring_algorithm.Run(graph);
			});
		analytics.initial_color_count = graph.GetColorCount();
		analytics.initial_coloring_collisions = graph.GetCollisions();
		this->run();
		return graph.GetColorCount();
	}
};

class TabuSearch : public GCAlgorithmInstance {
	int dlugosc_tabu{ 10 };
	int used_colors{ 0 };

	// Statystyki przerw między kolejnymi nowymi (lepszymi) rozwiązaniami w run()
	int total_iterations{ 0 };
	int max_iter_between{ 0 };
	double max_time_between{ 0.0 };

	// Helper methods
	bool TabuCore();

protected:
	void run() override;

public:
	TabuSearch(Graph& graph, RunCondition& run_condition, InitialColoringAlgorithm& init_col_alg);

	void RandomColoring();
	void ReduceColors();
	int GetUsedColors();
	int GetMaxIterBetween() const;
	double GetMaxTimeBetween() const;
	const ColoringHistory& GetColoringHistory() const { return coloring_history; }
};

#endif // TABUSEARCH_H