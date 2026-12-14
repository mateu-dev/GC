#pragma once

#include <vector>

struct Node
{
	int color{ 0 };
	Node() = default;
};

class Graph
{
protected:
	int vertex_count;

	std::vector<int> colors;

	bool** adjacency_matrix;
	std::vector<std::vector<int>> index_adjacency_list;

	int collisions = -1;
	int used_colors = 1;
	std::vector<std::vector<int>> color_adjacency;

	bool IsInRange(const int& index) const { return index >= 0 && index < vertex_count; }
	void RecalculateCollisions();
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

	const int GetColor(const int& index);
	void SetColor(const int& index, const int& color);
	int GetColorAdjacencyCount(const int& index, const int& color) { return color_adjacency[index][color]; }
};