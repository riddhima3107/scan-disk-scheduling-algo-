
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAX 100

int main()
{
    int diskSize, head, n;
    int requests[MAX];
    int path[MAX + 3];
    int count = 0;
    int totalMovement = 0;
    char direction[10];

    // Read input
    if (scanf("%d %d %9s %d", &diskSize,
              &head, direction, &n) != 4)
        return 1;

    if (diskSize < 1 || diskSize > 100000 ||
        head < 0 || head >= diskSize ||
        n < 0 || n > MAX)
        return 1;

    for (int i = 0; i < n; i++) {
        if (scanf("%d", &requests[i]) != 1 ||
            requests[i] < 0 || requests[i] >= diskSize)
            return 1;
    }

    // Sort requests in ascending order
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - i - 1; j++) {
            if (requests[j] > requests[j + 1]) {
                int temp = requests[j];
                requests[j] = requests[j + 1];
                requests[j + 1] = temp;
            }
        }
    }

    path[count++] = head;
    int current = head;

    if (strcmp(direction, "right") == 0) {

        // Service requests to the right
        for (int i = 0; i < n; i++) {
            if (requests[i] >= head &&
                requests[i] != head) {
                path[count++] = requests[i];
            }
        }

        // Move to right boundary
        if (current != diskSize - 1)
            path[count++] = diskSize - 1;

        // Service requests to the left
        for (int i = n - 1; i >= 0; i--) {
            if (requests[i] < head)
                path[count++] = requests[i];
        }
    }
    else if (strcmp(direction, "left") == 0) {

        // Service requests to the left
        for (int i = n - 1; i >= 0; i--) {
            if (requests[i] <= head &&
                requests[i] != head) {
                path[count++] = requests[i];
            }
        }

        // Move to left boundary
        if (current != 0)
            path[count++] = 0;

        // Service requests to the right
        for (int i = 0; i < n; i++) {
            if (requests[i] > head)
                path[count++] = requests[i];
        }
    }
    else {
        return 1;
    }

    // Calculate total head movement
    for (int i = 1; i < count; i++) {
        totalMovement += abs(path[i] - path[i - 1]);
    }

    // Return JSON
    printf("{\"path\":[");
    for (int i = 0; i < count; i++) {
        printf("%d", path[i]);
        if (i < count - 1)
            printf(",");
    }

    printf("],\"total\":%d}\n", totalMovement);

    return 0;
}
