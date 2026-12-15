#include "Graph.h"
#include <algorithm>
#include <vector>


void Graph::RecalculateCollisions()
{
	int node_count = GetVertexCount();
	int collisions = 0;
	for (int i = 0; i < node_count; i++) {
		int color = GetColor(i);
		for (int n : GetNeighbors(i))
			if (color == GetColor(n))
				collisions++;
	}
	this->collisions = collisions / 2;
}

void Graph::RecalculateColors()
{
	used_colors = 0;
	std::fill(color_counts.begin(), color_counts.end(), 0);

	for (int i = 0; i < GetVertexCount(); i++) {
		int color = GetColor(i);
		if (color_counts[color]++ == 0)
			used_colors++;
	}
}

Graph::Graph(const int& vertex_count) : vertex_count(vertex_count), adjacency_matrix(new bool* [vertex_count])
{
	index_adjacency_list.resize(vertex_count);
	for (int i = 0; i < vertex_count; i++)
	{
		adjacency_matrix[i] = new bool[vertex_count] {false};
		index_adjacency_list[i].reserve(vertex_count);
	}

	colors.resize(vertex_count);
	color_adjacency.resize(vertex_count, std::vector<int>(vertex_count, 0));
	color_counts.resize(vertex_count, 0);
	if (vertex_count > 0) {
		color_counts[0] = vertex_count;
		used_colors = 1;
	}
}

Graph::~Graph()
{
	for (int i = 0; i < vertex_count; i++)
		delete[] adjacency_matrix[i];
	delete[] adjacency_matrix;
}

void Graph::AddEdge(const int& from, const int& to)
{
	adjacency_matrix[from][to] = 1;
	adjacency_matrix[to][from] = 1;

	index_adjacency_list[from].push_back(to);
	index_adjacency_list[to].push_back(from);

	++color_adjacency[from][colors[to]];
	++color_adjacency[to][colors[from]];
}

bool Graph::ExistsEdge(const int& from, const int& to)
{
	return adjacency_matrix[from][to];
}

const std::vector<int>& Graph::GetNeighbors(const int& index)
{
	return index_adjacency_list[index];
}

const int Graph::GetColor(const int& index)
{
	return colors[index];
}

void Graph::SetColor(const int& index, const int& new_color)
{
	int old_color = GetColor(index);

	if (old_color == new_color) return;

	for (int neighbor : GetNeighbors(index)) {
		int neighbor_color = GetColor(neighbor);
		if (collisions >= 0) {
			if (neighbor_color == old_color) --collisions;
			if (neighbor_color == new_color) ++collisions;
		}

		++color_adjacency[neighbor][new_color];
		--color_adjacency[neighbor][old_color];

	}

	if (--color_counts[old_color] == 0) --used_colors;
	if (color_counts[new_color]++ == 0) ++used_colors;

	colors[index] = new_color;
}

void Graph::RemapColors() {
	int node_count = GetVertexCount();
	std::vector<bool> color_present(color_counts.size(), false);

	for (int i = 0; i < node_count; i++) {
		int c = GetColor(i);
		if (c >= 0 && c < static_cast<int>(color_present.size())) {
			color_present[c] = true;
		}
	}

	// Remap colors to be contiguous: 0 .. new_used_colors - 1
	std::vector<int> remap(color_present.size(), 0);
	int new_count = 0;
	for (int c = 0; c < static_cast<int>(color_present.size()); c++) {
		if (color_present[c]) {
			remap[c] = new_count++;
		}
	}

	for (int i = 0; i < node_count; i++) {
		int c = GetColor(i);
		if (c >= 0 && c < static_cast<int>(remap.size())) {
			SetColor(i, remap[c]);
		}
	}
	used_colors = new_count;
}

