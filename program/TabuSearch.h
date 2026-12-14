#ifndef TABUSEARCH_H
#define TABUSEARCH_H

#include "Graph.h"
#include "StopConditions.h"
#include <chrono>
#include <unordered_set>
#include <vector>

using Coloring = std::vector<int>;

class InitialColoringAlgorithm {
public:
	virtual void Run(Graph& graph) = 0;
};

class GreedyColoring : public InitialColoringAlgorithm {
public:
	void Run(Graph& graph) override;
};

class GCAlgorithmInstance {
protected:
	using Clock = std::chrono::steady_clock;

	Graph& graph;
	RunCondition& run_condition;
	InitialColoringAlgorithm& initial_coloring_algorithm;

	std::vector<Coloring> saved_colorings;


	GCAlgorithmInstance(Graph& graph, RunCondition& run_condition, InitialColoringAlgorithm& init_col_alg) :
		graph(graph),
		run_condition(run_condition),
		initial_coloring_algorithm(init_col_alg) {
	}
	virtual void run() = 0;

	// Utilities
	int SaveColoring();
	void RestoreLastColoring();
	void RestoreColoring(const int& cid);

	int CountColors() {
		std::unordered_set<int> used;
		int size = graph.GetVertexCount();
		used.reserve(size);
		for (int i = 0;i < size;i++)
			used.emplace(graph.GetColor(i));

		return used.size();

	}
public:
	int operator ()() {
		run_condition.Reset();
		initial_coloring_algorithm.Run(graph);
		this->run();
		return CountColors();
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
	void RemapColors();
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
};

#endif // TABUSEARCH_H