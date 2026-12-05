
.PHONY: run test bench

# Build and start MongoDB + VoxGuard
run:
	docker-compose up --build

# Run the automated test suite
test:
	cd src/server && npx tsx --test ../../tests/*.test.ts

# Run the rule-engine benchmark
bench:
	cd src/server && npx tsx src/scripts/benchmark.ts
