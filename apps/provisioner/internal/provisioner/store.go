package provisioner

import "sync"

// Store is a thread-safe in-memory store for provisioning jobs.
// It uses copy-on-read semantics: Get returns a copy of the job,
// preventing callers from modifying internal state.
type Store struct {
	mu   sync.RWMutex
	jobs map[string]*Job
}

// NewStore creates a new empty job store.
func NewStore() *Store {
	return &Store{jobs: make(map[string]*Job)}
}

// Get returns a copy of the job for the given instance ID.
// The second return value is false if the job does not exist.
func (s *Store) Get(instanceID string) (*Job, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	j, ok := s.jobs[instanceID]
	if !ok {
		return nil, false
	}
	// Return a copy to prevent data races on the caller side.
	cp := *j
	return &cp, true
}

// Set stores or updates a job. The job is keyed by its InstanceID.
func (s *Store) Set(job *Job) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.jobs[job.InstanceID] = job
}

// Delete removes a job from the store.
func (s *Store) Delete(instanceID string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.jobs, instanceID)
}
