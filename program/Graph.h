#pragma once

#include <vector>

class Graph
{
protected:
	int vertex_count;

	std::vector<int> colors;

	bool** adjacency_matrix;
	std::vector<std::vector<int>> index_adjacency_list;

	int collisions = -1;
	std::vector<std::vector<int>> color_adjacency;

	int used_colors = 0;
	std::vector<int> color_counts;

	bool IsInRange(const int& index) const { return index >= 0 && index < vertex_count; }
	void RecalculateCollisions();
	void RecalculateColors();
public:
	Graph(const int& node_count);
	virtual ~Graph();

	int GetVertexCount() const { return vertex_count; }
	int GetCollisions() {
		if (collisions < 0)
			RecalculateCollisions();
		return collisions;
	}

	void AddEdge(const int& from, const int& to);
	bool ExistsEdge(const int& from, const int& to);

	const std::vector<int>& GetNeighbors(const int& index);

	// Coloring utilities
	const int GetColor(const int& index);
	void SetColor(const int& index, const int& color);
	int GetColorAdjacencyCount(const int& index, const int& color) { return color_adjacency[index][color]; }

	void RemapColors();
	int GetColorCount()const { return used_colors; }
};