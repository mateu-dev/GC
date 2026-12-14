#include "Graph.h"
#include "StopConditions.h"
#include "TabuSearch.h"
#include <algorithm>
#include <chrono>
#include <climits>
#include <cstdlib>
#include <ctime>
#include <vector>

// Removes gaps in colors and detects if even fewer colors are actually used
void TabuSearch::RemapColors() {
	int node_count = graph.GetVertexCount();
	std::vector<bool> color_present(used_colors + 1, false);

	for (int i = 0; i < node_count; i++) {
		int c = graph.GetColor(i);
		if (c >= 1 && c <= used_colors) {
			color_present[c] = true;
		}
	}

	// Remap colors to be contiguous: 1 .. new_used_colors
	std::vector<int> remap(used_colors + 1, 0);
	int new_count = 0;
	for (int c = 1; c <= used_colors; c++) {
		if (color_present[c]) {
			new_count++;
			remap[c] = new_count;
		}
	}

	for (int i = 0; i < node_count; i++) {
		int c = graph.GetColor(i);
		if (c >= 1 && c <= used_colors) {
			graph.SetColor(i, remap[c]);
		}
	}
	used_colors = new_count;
}

int GCAlgorithmInstance::SaveColoring() {
	int node_count = graph.GetVertexCount();
	std::vector<int> dest(node_count);
	for (int i = 0; i < node_count; i++) {
		dest[i] = graph.GetColor(i);
	}

	saved_colorings.push_back(dest);
	return saved_colorings.size() - 1;
}

void GCAlgorithmInstance::RestoreLastColoring() {
	RestoreColoring(saved_colorings.size() - 1);
}
void GCAlgorithmInstance::RestoreColoring(const int& cid) {
	int node_count = graph.GetVertexCount();
	auto& save = saved_colorings[cid];
	for (int i = 0; i < node_count; i++) {
		graph.SetColor(i, save[i]);
	}
}

TabuSearch::TabuSearch(Graph& graph, RunCondition& run_condition, InitialColoringAlgorithm& init_col_alg) : GCAlgorithmInstance(graph, run_condition, init_col_alg) {}

void GreedyColoring::Run(Graph& graph) {
	int node_count = graph.GetVertexCount();
	int used_colors = 0;

	for (int i = 0; i < node_count; i++) {
		std::vector<int> neighbors = graph.GetNeighbors(i);
		int current_node_color = graph.GetColor(i);
		graph.SetColor(i, 0); // Reset color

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
				break;
			}
		}
		if (current_node_color == 0) {
			used_colors++;
			graph.SetColor(i, used_colors);
		}
	}
}

void TabuSearch::RandomColoring()
{
	srand(time(NULL));
	int node_count = graph.GetVertexCount();

	if (node_count == 0) {
		used_colors = 0;
		return;
	}

	used_colors = node_count;

	for (int i = 0; i < node_count; ++i) {
		graph.SetColor(i, 1 + rand() % node_count);
	}
}

void TabuSearch::ReduceColors() {
	if (used_colors <= 1) return;

	int node_count = graph.GetVertexCount();
	std::vector<int> colors_amount_array(used_colors, 0);

	for (int i = 0; i < node_count; i++) {
		int col = graph.GetColor(i);
		if (col >= 1 && col <= used_colors) {
			colors_amount_array[col]++;
		}
	}

	// Choose the color used the least
	int color_to_remove = 1;
	int min_color_count = INT_MAX;
	for (int i = 0; i < used_colors; i++) {
		if (colors_amount_array[i] < min_color_count) {
			min_color_count = colors_amount_array[i];
			color_to_remove = i;
		}
	}

	// Reassign nodes of the removed color to the best alternative color
	for (int i = 0; i < node_count; i++) {
		int node_color = graph.GetColor(i);
		if (node_color == color_to_remove) {
			int min_collisions = INT_MAX;
			int color_with_least_collisions = 1;
			std::vector<int> neighbours = graph.GetNeighbors(i);

			for (int new_color = 0; new_color < used_colors; new_color++) {
				if (new_color == color_to_remove) continue;
				int local_collisions = 0;
				for (int neighbour : neighbours) {
					if (graph.GetColor(neighbour) == new_color) local_collisions++;
				}
				if (local_collisions < min_collisions) {
					min_collisions = local_collisions;
					color_with_least_collisions = new_color;
				}
			}
			graph.SetColor(i, color_with_least_collisions);
		}
	}

	// Compact immediately while used_colors still reflects the max color ID (8),
	// so CompactColors() sees all colors 1..8 and updates used_colors to 7.
	RemapColors();
}

bool TabuSearch::TabuCore() {
	int node_count = graph.GetVertexCount();
	int collisions = graph.GetCollisions();
	if (collisions == 0) return true;
	if (node_count == 0) return false;

	std::vector<std::vector<int>> tabu_matrix(node_count, std::vector<int>(used_colors, 0));

	int min_historical_collisions = collisions;
	int current_global_collisions = collisions;

	int iteration = 1;
	while (true) {
		if (!run_condition.ShouldContinue()) break;

		int best_candidate_collisions = INT_MAX;
		int best_candidate_node = 0;
		int best_candidate_color = graph.GetColor(0);

		for (int node = 0; node < node_count; node++) {
			int current_node_color = graph.GetColor(node);
			int old_color = current_node_color;
			int previous_local_collisions = graph.GetColorAdjacencyCount(node, old_color);

			for (int color = 0; color < used_colors; color++) {
				if (old_color == color) continue;

				int current_after_change_local_collisions = graph.GetColorAdjacencyCount(node, color);

				int proposed_global_collisions =
					current_global_collisions
					- previous_local_collisions
					+ current_after_change_local_collisions;

				if (proposed_global_collisions < best_candidate_collisions) {
					bool is_tabu = (iteration <= tabu_matrix[node][color]);
					// Aspiration criterion: allow tabu move if it breaks historical best
					if (!is_tabu || proposed_global_collisions < min_historical_collisions) {
						best_candidate_collisions = proposed_global_collisions;
						best_candidate_node = node;
						best_candidate_color = color;
					}
				}
			}
		}

		if (best_candidate_collisions == INT_MAX) {
			break;
		}

		// Apply move and update Tabu matrix
		int old_color = graph.GetColor(best_candidate_node);
		tabu_matrix[best_candidate_node][old_color] = iteration + dlugosc_tabu;
		graph.SetColor(best_candidate_node, best_candidate_color);

		current_global_collisions = best_candidate_collisions;
		if (current_global_collisions < min_historical_collisions) {
			min_historical_collisions = current_global_collisions;
		}

		iteration++;
		total_iterations++;
		run_condition.IterationCompleted();

		if (current_global_collisions == 0) {
			collisions = 0;
			return true; // Success: Found valid coloring with current colors
		}
	}

	collisions = current_global_collisions;
	return (collisions == 0);
}

void TabuSearch::run() {
	const auto start_time = Clock::now();
	total_iterations = 0;
	max_iter_between = 0;
	max_time_between = 0.0;

	int last_improvement_iter = 0;
	auto last_improvement_time = start_time;

	int best_valid_colors = used_colors;
	int coloring = SaveColoring();


	auto stop_algorithm = [&]() {
		RestoreColoring(coloring);
		used_colors = best_valid_colors;
		};

	// Outer loop to continuously reduce colors and attempt Tabu optimization
	while (used_colors > 1) {
		if (!run_condition.ShouldContinue()) {
			stop_algorithm();
			break;
		}

		ReduceColors();
		RemapColors();

		bool success = TabuCore();

		if (success) {
			// If Tabu succeeded (0 collisions), compact colors further
			// in case it naturally eliminated another color, then save state.
			RemapColors();

			const auto now = Clock::now();
			const int iter_gap = total_iterations - last_improvement_iter;
			const double time_gap = std::chrono::duration<double>(now - last_improvement_time).count();

			max_iter_between = std::max(max_iter_between, iter_gap);
			max_time_between = std::max(max_time_between, time_gap);

			last_improvement_iter = total_iterations;
			last_improvement_time = now;

			best_valid_colors = used_colors;
			coloring = SaveColoring();
			run_condition.ImprovementFound();
		}
		else {
			stop_algorithm();
			break;
		}
	}
}

int TabuSearch::GetUsedColors() {
	return used_colors;
}

int TabuSearch::GetMaxIterBetween() const {
	return max_iter_between;
}

double TabuSearch::GetMaxTimeBetween() const {
	return max_time_between;
}