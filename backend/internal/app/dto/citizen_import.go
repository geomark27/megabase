package dto

type ImportError struct {
	Row    int      `json:"row"`
	Errors []string `json:"errors"`
}

type ImportSummary struct {
	TotalRows    int           `json:"total_rows"`
	CreatedCount int           `json:"created_count"`
	Errors       []ImportError `json:"errors"`
}
