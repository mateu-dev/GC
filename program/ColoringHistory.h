#pragma once

#include "Graph.h"
#include <sstream>
#include <string>
#include <utility>
#include <vector>

using Coloring = std::vector<int>;

class ColoringHistory {
	std::vector<Coloring> saved_colorings;

public:
	int Save(Graph& graph) {
		Coloring coloring;
		int node_count = graph.GetVertexCount();
		coloring.reserve(node_count);

		for (int i = 0; i < node_count; i++)
			coloring.push_back(graph.GetColor(i));

		saved_colorings.push_back(std::move(coloring));
		return static_cast<int>(saved_colorings.size() - 1);
	}

	void Restore(Graph& graph, const int& coloring_id) const {
		const Coloring& coloring = saved_colorings.at(coloring_id);
		int node_count = graph.GetVertexCount();

		for (int i = 0; i < node_count; i++)
			graph.SetColor(i, coloring.at(i));
	}

	std::size_t Size() const {
		return saved_colorings.size();
	}

	std::string SerializeAsCharArray(const int& coloring_id) const {
		const Coloring& coloring = saved_colorings.at(coloring_id);
		std::ostringstream output;
		output << "[";

		for (std::size_t i = 0; i < coloring.size(); i++) {
			if (i > 0)
				output << ",";

			output << coloring[i];
		}

		output << "]";
		return output.str();
	}
};
