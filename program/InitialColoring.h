#pragma once
#include "Graph.h"
#include "IInterchangeable.h"
#include <cstdlib>
#include <ctime>
#include <vector>

class InitialColoringAlgorithm : public IInterchangeable {
public:
	virtual ~InitialColoringAlgorithm() = default;
	virtual constexpr const char* GetName() = 0;
	virtual void Run(Graph& graph) = 0;
};

class GreedyColoring : public InitialColoringAlgorithm {
public:
	constexpr const char* GetName() override {
		return "GREEDY";
	}

	void Run(Graph& graph) override {
		int node_count = graph.GetVertexCount();
		int used_colors = 0;

		for (int i = 0; i < node_count; i++) {
			std::vector<int> neighbors = graph.GetNeighbors(i);
			bool colored = false;

			for (int color = 0; color < used_colors; color++) {
				bool can_use_color = true;
				for (int neighbor : neighbors) {
					if (graph.GetColor(neighbor) == color) {
						can_use_color = false;
						break;
					}
				}
				if (can_use_color) {
					graph.SetColor(i, color);
					colored = true;
					break;
				}
			}
			if (!colored) {
				graph.SetColor(i, used_colors);
				used_colors++;
			}
		}
	};
};

class RandomColoring : public InitialColoringAlgorithm {
public:
	RandomColoring(int seed) {
		srand(seed < 0 ? time(NULL) : seed);
	}

	constexpr const char* GetName() override {
		return "RANDOM";
	}

	void Run(Graph& graph) override {
		int node_count = graph.GetVertexCount();

		if (node_count == 0) {
			return;
		}

		for (int i = 0; i < node_count; ++i) {
			graph.SetColor(i, rand() % node_count);
		}
	};
};

